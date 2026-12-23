import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AuditAction, MCP_PATH } from '@polaris/schema';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { Database } from '@/infra/prisma/index.ts';
import { RevocationBus, RevocationKind } from '@/infra/realtime/index.ts';
import { OAuthProtocolError } from '@/modules/oauth/oauth-error.ts';
import {
  ACCESS_TOKEN_PREFIX,
  asRecord,
  assertResourceMatch,
  buildTokenResponse,
  createOAuthGrantRow,
  normalizeResource,
  OAuthGrantType,
  type OAuthTokenResponse,
  optionalString,
  REFRESH_TOKEN_PREFIX,
  requiredString,
  revokeGrantFamily,
  type TenantTx,
} from '@/modules/oauth/oauth-token-helpers.ts';
import { verifyPkceS256 } from '@/modules/oauth/pkce.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';

interface AuthCodeExchangeInput {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  clientId: string;
}

interface RefreshCheckRow {
  id: string;
  userId: string;
  clientId: string | null;
  revokedAt: Date | null;
  refreshConsumedAt: Date | null;
  refreshFamilyId: string | null;
  refreshExpiresAt: Date | null;
}

function isReusedToken(row: RefreshCheckRow): boolean {
  return (
    row.refreshConsumedAt !== null ||
    (row.revokedAt !== null && row.refreshFamilyId !== null)
  );
}

function assertRefreshActive(row: RefreshCheckRow, now: Date): void {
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

/** OAuth 2.1 토큰 발급 · 리프레시 로테이션/재사용 탐지 · RFC 7009 폐기 */
@Injectable()
export class OAuthTokenService {
  private readonly db: Database;
  private readonly revocations: RevocationBus;
  private readonly mcpResource: string;

  constructor(
    @Inject(Database) db: Database,
    @Inject(RevocationBus) revocations: RevocationBus,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN'>,
  ) {
    this.db = db;
    this.revocations = revocations;
    this.mcpResource = `${env.APP_ORIGIN.replace(/\/$/, '')}${MCP_PATH}`;
  }

  exchangeToken(rawBody: unknown): Promise<OAuthTokenResponse> {
    const body = asRecord(rawBody);
    const grantType = requiredString(body, 'grant_type');
    if (grantType === OAuthGrantType.AuthorizationCode) {
      return this.exchangeAuthCode(body);
    }
    if (grantType === OAuthGrantType.RefreshToken) {
      return this.exchangeRefreshToken(body);
    }
    throw new OAuthProtocolError(
      'unsupported_grant_type',
      '지원하지 않는 grant_type입니다.',
    );
  }

  async revokeToken(rawBody: unknown): Promise<void> {
    const rawToken = optionalString(asRecord(rawBody), 'token');
    if (!rawToken) {
      return;
    }
    const hash = sha256Hex(rawToken);
    const workspaceId =
      (await this.db.agentGrantWorkspace(hash)) ??
      (await this.db.agentGrantWorkspaceByRefresh(hash));
    if (workspaceId === null) {
      return;
    }
    const revokedIds = await this.revokeMatchingGrant(workspaceId, hash);
    this.broadcastRevocations(workspaceId, revokedIds);
  }

  private revokeMatchingGrant(
    workspaceId: string,
    hash: string,
  ): Promise<string[]> {
    return this.db.tenant(workspaceId).$transaction(async (tx) => {
      const target = await tx.agentGrant.findFirst({
        where: { OR: [{ tokenHash: hash }, { refreshHash: hash }] },
      });
      if (!target || target.revokedAt !== null) {
        return [];
      }
      const revokedIds = await revokeGrantFamily(tx, target);
      await recordAudit(tx, {
        workspaceId,
        actorUserId: target.userId,
        action: AuditAction.AgentGrantRevoke,
        targetType: AuditTarget.AgentGrant,
        targetId: target.id,
        targetLabel: target.name,
      });
      return revokedIds;
    });
  }

  private async exchangeAuthCode(
    body: Record<string, unknown>,
  ): Promise<OAuthTokenResponse> {
    const input: AuthCodeExchangeInput = {
      code: requiredString(body, 'code'),
      codeVerifier: requiredString(body, 'code_verifier'),
      redirectUri: requiredString(body, 'redirect_uri'),
      clientId: requiredString(body, 'client_id'),
    };
    assertResourceMatch(optionalString(body, 'resource'), this.mcpResource);

    const workspaceId = await this.db.oauthAuthCodeWorkspace(
      sha256Hex(input.code),
    );
    if (workspaceId === null) {
      throw new OAuthProtocolError(
        'invalid_grant',
        '유효하지 않은 인가 코드입니다.',
      );
    }

    const accessToken = `${ACCESS_TOKEN_PREFIX}${newRandomToken()}`;
    const refreshToken = `${REFRESH_TOKEN_PREFIX}${newRandomToken()}`;
    const scopes = await this.consumeCode(workspaceId, {
      ...input,
      accessToken,
      refreshToken,
    });
    return buildTokenResponse(accessToken, refreshToken, scopes);
  }

  private consumeCode(
    workspaceId: string,
    input: AuthCodeExchangeInput & {
      accessToken: string;
      refreshToken: string;
    },
  ): Promise<string[]> {
    const now = new Date();
    const codeHash = sha256Hex(input.code);
    return this.db.tenant(workspaceId).$transaction(async (tx) => {
      const row = await tx.oAuthAuthCode.findUnique({ where: { codeHash } });
      if (
        !row ||
        row.consumedAt !== null ||
        row.expiresAt.getTime() <= now.getTime() ||
        row.clientId !== input.clientId ||
        row.redirectUri !== input.redirectUri ||
        normalizeResource(row.resource) !== this.mcpResource ||
        !verifyPkceS256(input.codeVerifier, row.codeChallenge)
      ) {
        throw new OAuthProtocolError(
          'invalid_grant',
          '인가 코드 검증에 실패했습니다.',
        );
      }
      await tx.oAuthAuthCode.update({
        where: { id: row.id },
        data: { consumedAt: now },
      });
      const created = await createOAuthGrantRow(tx, {
        workspaceId,
        userId: row.userId,
        clientName: row.clientName,
        clientId: row.clientId,
        accessToken: input.accessToken,
        refreshToken: input.refreshToken,
        familyId: randomUUID(),
        resource: this.mcpResource,
        scopes: row.scopes,
        projectIds: row.projectIds,
        now,
      });
      await recordAudit(tx, {
        workspaceId,
        actorUserId: row.userId,
        action: AuditAction.AgentGrantCreate,
        targetType: AuditTarget.AgentGrant,
        targetId: created.id,
        targetLabel: created.name,
      });
      return row.scopes;
    });
  }

  private async exchangeRefreshToken(
    body: Record<string, unknown>,
  ): Promise<OAuthTokenResponse> {
    const refreshToken = requiredString(body, 'refresh_token');
    const clientId = optionalString(body, 'client_id');
    assertResourceMatch(optionalString(body, 'resource'), this.mcpResource);

    const refreshHash = sha256Hex(refreshToken);
    const workspaceId = await this.db.agentGrantWorkspaceByRefresh(refreshHash);
    if (workspaceId === null) {
      throw new OAuthProtocolError(
        'invalid_grant',
        '유효하지 않은 리프레시 토큰입니다.',
      );
    }

    const result = await this.db
      .tenant(workspaceId)
      .$transaction((tx) =>
        this.rotateInTx(tx, workspaceId, refreshHash, clientId),
      );
    this.broadcastRevocations(workspaceId, result.revokedIds);
    if (result.reused) {
      throw new OAuthProtocolError(
        'invalid_grant',
        '리프레시 토큰 재사용이 감지되어 연결을 모두 해제했습니다.',
      );
    }
    return result.response;
  }

  private async rotateInTx(
    tx: TenantTx,
    workspaceId: string,
    refreshHash: string,
    clientId: string | null,
  ): Promise<
    | { reused: true; revokedIds: string[] }
    | { reused: false; revokedIds: string[]; response: OAuthTokenResponse }
  > {
    const current = await tx.agentGrant.findUnique({ where: { refreshHash } });
    if (!current || (clientId !== null && current.clientId !== clientId)) {
      throw new OAuthProtocolError(
        'invalid_grant',
        '유효하지 않은 리프레시 토큰입니다.',
      );
    }
    if (isReusedToken(current)) {
      return { reused: true, revokedIds: await revokeGrantFamily(tx, current) };
    }
    const now = new Date();
    assertRefreshActive(current, now);
    const member = await tx.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: current.userId } },
      select: { userId: true },
    });
    if (!member) {
      throw new OAuthProtocolError(
        'invalid_grant',
        '팀 멤버십이 유효하지 않습니다.',
      );
    }
    const newAccess = `${ACCESS_TOKEN_PREFIX}${newRandomToken()}`;
    const newRefresh = `${REFRESH_TOKEN_PREFIX}${newRandomToken()}`;
    await tx.agentGrant.update({
      where: { id: current.id },
      data: { refreshConsumedAt: now, revokedAt: now },
    });
    await createOAuthGrantRow(tx, {
      workspaceId,
      userId: current.userId,
      clientName: current.clientName,
      clientId: current.clientId,
      accessToken: newAccess,
      refreshToken: newRefresh,
      familyId: current.refreshFamilyId,
      resource: current.resource ?? this.mcpResource,
      scopes: current.scopes,
      projectIds: current.projectIds,
      now,
    });
    return {
      reused: false,
      revokedIds: [current.id],
      response: buildTokenResponse(newAccess, newRefresh, current.scopes),
    };
  }

  private broadcastRevocations(workspaceId: string, grantIds: string[]): void {
    for (const grantId of grantIds) {
      this.revocations.revoke({
        kind: RevocationKind.AgentGrant,
        workspaceId,
        grantId,
      });
    }
  }
}
