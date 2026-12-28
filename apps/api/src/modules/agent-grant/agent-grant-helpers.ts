import { HttpStatus } from '@nestjs/common';
import {
  AgentGrantType,
  type AgentGrantSummary,
  AgentScope,
  ErrorCode,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { AgentGrant as AgentGrantRow } from '@/infra/prisma/index.ts';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';

export interface GrantWithMember extends AgentGrantRow {
  workspace: { id: string; slug: string; name: string };
  member: {
    role: McpPrincipal['actor']['role'];
    user: { name: string; email: string };
  };
}

export function toGrantSummary(row: AgentGrantRow): AgentGrantSummary {
  return {
    id: row.id,
    grantType: AgentGrantType.parse(row.grantType),
    name: row.name,
    clientName: row.clientName,
    scopes: row.scopes.map((scope) => AgentScope.parse(scope)),
    projectIds: row.projectIds,
    expiresAt: row.expiresAt.toISOString(),
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function tokenInvalid(): AppError {
  return new AppError(
    ErrorCode.AgentTokenInvalid,
    HttpStatus.UNAUTHORIZED,
    '유효하지 않은 에이전트 토큰입니다.',
  );
}

export function tokenRevoked(): AppError {
  return new AppError(
    ErrorCode.AgentTokenRevoked,
    HttpStatus.UNAUTHORIZED,
    '폐기된 에이전트 토큰입니다.',
  );
}

export function tokenExpired(): AppError {
  return new AppError(
    ErrorCode.AgentTokenExpired,
    HttpStatus.UNAUTHORIZED,
    '만료된 에이전트 토큰입니다.',
  );
}

/** 리프레시로 행이 바뀌어도 같은 앱 연결의 ID. PAT는 행 하나가 연결 하나다 */
export function connectionIdOf(row: {
  id: string;
  refreshFamilyId: string | null;
}): string {
  return row.refreshFamilyId ?? row.id;
}

export function toMcpPrincipal(row: GrantWithMember): McpPrincipal {
  return {
    actor: {
      workspaceId: row.workspace.id,
      role: row.member.role,
      userId: row.userId,
      slug: row.workspace.slug,
      name: row.workspace.name,
    },
    userName: row.member.user.name,
    userEmail: row.member.user.email,
    grantId: row.id,
    connectionId: connectionIdOf(row),
    grantType: AgentGrantType.parse(row.grantType),
    clientName: row.clientName,
    scopes: new Set(row.scopes.map((scope) => AgentScope.parse(scope))),
    projectIds: new Set(row.projectIds),
  };
}
