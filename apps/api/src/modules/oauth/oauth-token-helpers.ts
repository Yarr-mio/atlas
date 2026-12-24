import { randomUUID } from 'node:crypto';
import { AgentGrantType } from '@polaris/schema';
import { sha256Hex } from '@/common/crypto/token.ts';
import type { Database } from '@/infra/prisma/index.ts';
import { OAuthProtocolError } from '@/modules/oauth/oauth-error.ts';

export const OAuthGrantType = {
  AuthorizationCode: 'authorization_code',
  RefreshToken: 'refresh_token',
} as const;

export const ACCESS_TOKEN_PREFIX = 'oat_';
export const REFRESH_TOKEN_PREFIX = 'oar_';
export const ACCESS_TTL_SECONDS = 3_600;
export const MS_PER_SECOND = 1_000;
export const MS_PER_DAY = 86_400_000;
export const REFRESH_TTL_DAYS = 30;

export type TenantTx = Parameters<
  Parameters<ReturnType<Database['tenant']>['$transaction']>[0]
>[0];

export interface OAuthTokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  scope: string;
}

export interface IssuedGrantInput {
  workspaceId: string;
  userId: string;
  clientName: string | null;
  clientId: string | null;
  accessToken: string;
  refreshToken: string;
  familyId: string | null;
  resource: string;
  scopes: string[];
  projectIds: string[];
  now: Date;
}

export function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

export function requiredString(
  body: Record<string, unknown>,
  key: string,
): string {
  const value = body[key];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new OAuthProtocolError(
      'invalid_request',
      `${key} 파라미터가 필요합니다.`,
    );
  }
  return value.trim();
}

export function optionalString(
  body: Record<string, unknown>,
  key: string,
): string | null {
  const value = body[key];
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }
  return value.trim();
}

export function normalizeResource(uri: string): string {
  return uri.replace(/\/$/, '');
}

export function assertResourceMatch(
  resource: string | null,
  expected: string,
): void {
  if (resource !== null && normalizeResource(resource) !== expected) {
    throw new OAuthProtocolError(
      'invalid_grant',
      'resource가 일치하지 않습니다.',
    );
  }
}

export function buildTokenResponse(
  accessToken: string,
  refreshToken: string,
  scopes: readonly string[],
): OAuthTokenResponse {
  return {
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: ACCESS_TTL_SECONDS,
    refresh_token: refreshToken,
    scope: scopes.join(' '),
  };
}

export function createOAuthGrantRow(tx: TenantTx, input: IssuedGrantInput) {
  return tx.agentGrant.create({
    data: {
      workspaceId: input.workspaceId,
      userId: input.userId,
      grantType: AgentGrantType.enum.oauth,
      name: input.clientName ?? 'OAuth App',
      clientName: input.clientName,
      clientId: input.clientId,
      tokenHash: sha256Hex(input.accessToken),
      refreshHash: sha256Hex(input.refreshToken),
      refreshFamilyId: input.familyId ?? randomUUID(),
      refreshExpiresAt: new Date(
        input.now.getTime() + REFRESH_TTL_DAYS * MS_PER_DAY,
      ),
      resource: input.resource,
      scopes: input.scopes,
      projectIds: input.projectIds,
      expiresAt: new Date(
        input.now.getTime() + ACCESS_TTL_SECONDS * MS_PER_SECOND,
      ),
    },
  });
}

export async function revokeGrantFamily(
  tx: TenantTx,
  target: { id: string; refreshFamilyId: string | null },
): Promise<string[]> {
  const where = target.refreshFamilyId
    ? { refreshFamilyId: target.refreshFamilyId, revokedAt: null }
    : { id: target.id, revokedAt: null };
  const rows = await tx.agentGrant.findMany({ where, select: { id: true } });
  await tx.agentGrant.updateMany({ where, data: { revokedAt: new Date() } });
  return rows.map((row) => row.id);
}

export interface RefreshCheckRow {
  id: string;
  userId: string;
  clientId: string | null;
  revokedAt: Date | null;
  refreshConsumedAt: Date | null;
  refreshFamilyId: string | null;
  refreshExpiresAt: Date | null;
}

export function isReusedToken(row: RefreshCheckRow): boolean {
  return (
    row.refreshConsumedAt !== null ||
    (row.revokedAt !== null && row.refreshFamilyId !== null)
  );
}

export function assertRefreshActive(row: RefreshCheckRow, now: Date): void {
  const expired =
    row.refreshExpiresAt === null ||
    row.refreshExpiresAt.getTime() <= now.getTime();
  if (row.revokedAt !== null || expired) {
    throw new OAuthProtocolError(
      'invalid_grant',
      '만료되었거나 폐기된 토큰입니다.',
    );
  }
}
