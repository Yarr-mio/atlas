import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  AgentGrantType,
  type AgentGrantSummary,
  AgentScope,
  AuditAction,
  type CreateAgentGrantInput,
  type CreatedAgentGrant,
  ErrorCode,
} from '@polaris/schema';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  type AgentGrant as AgentGrantRow,
  Database,
} from '@/infra/prisma/index.ts';
import { RevocationBus, RevocationKind } from '@/infra/realtime/index.ts';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const PAT_PREFIX = 'pat_';
const MS_PER_DAY = 86_400_000;
const LAST_USED_UPDATE_INTERVAL_MS = 60_000;

function toSummary(row: AgentGrantRow): AgentGrantSummary {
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

function tokenInvalid(): AppError {
  return new AppError(
    ErrorCode.AgentTokenInvalid,
    HttpStatus.UNAUTHORIZED,
    '유효하지 않은 에이전트 토큰입니다.',
  );
}

function tokenRevoked(): AppError {
  return new AppError(
    ErrorCode.AgentTokenRevoked,
    HttpStatus.UNAUTHORIZED,
    '폐기된 에이전트 토큰입니다.',
  );
}

function tokenExpired(): AppError {
  return new AppError(
    ErrorCode.AgentTokenExpired,
    HttpStatus.UNAUTHORIZED,
    '만료된 에이전트 토큰입니다.',
  );
}

/** 에이전트 위임 자격(PAT · OAuth 2.1 공통) 발급 · 목록 · 폐기 · Bearer 검증 */
@Injectable()
export class AgentGrantService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly revocations: RevocationBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(RevocationBus) revocations: RevocationBus,
  ) {
    this.db = db;
    this.access = access;
    this.revocations = revocations;
  }

  async listMine(userId: string, ws: string): Promise<AgentGrantSummary[]> {
    const actor = await this.access.actorFor(ws, userId);
    const rows = await this.db.tenant(actor.workspaceId).agentGrant.findMany({
      where: {
        userId: actor.userId,
        revokedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toSummary);
  }

  async createPat(
    userId: string,
    ws: string,
    input: CreateAgentGrantInput,
  ): Promise<CreatedAgentGrant> {
    const actor = await this.access.actorFor(ws, userId);
    const rawToken = `${PAT_PREFIX}${newRandomToken()}`;
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + input.expiresInDays * MS_PER_DAY);

    const row = await this.db
      .tenant(actor.workspaceId)
      .$transaction(async (tx) => {
        if (input.projectIds.length > 0) {
          const found = await tx.project.count({
            where: {
              id: { in: input.projectIds },
              deletedAt: null,
            },
          });
          if (found !== input.projectIds.length) {
            throw notFoundError('선택한 프로젝트를 찾을 수 없습니다.');
          }
        }
        const created = await tx.agentGrant.create({
          data: {
            workspaceId: actor.workspaceId,
            userId: actor.userId,
            grantType: AgentGrantType.enum.pat,
            name: input.name,
            clientName: 'PAT',
            tokenHash,
            scopes: input.scopes,
            projectIds: input.projectIds,
            expiresAt,
          },
        });
        await recordAudit(tx, {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          action: AuditAction.AgentGrantCreate,
          targetType: AuditTarget.AgentGrant,
          targetId: created.id,
          targetLabel: created.name,
        });
        return created;
      });

    return {
      grant: toSummary(row),
      token: rawToken,
    };
  }

  async revokeMine(userId: string, ws: string, grantId: string): Promise<void> {
    const actor = await this.access.actorFor(ws, userId);
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      const current = await tx.agentGrant.findFirst({
        where: {
          id: grantId,
          userId: actor.userId,
          revokedAt: null,
        },
      });
      if (!current) {
        throw notFoundError('토큰을 찾을 수 없습니다.');
      }
      await tx.agentGrant.update({
        where: { id: current.id },
        data: { revokedAt: new Date() },
      });
      await recordAudit(tx, {
        workspaceId: actor.workspaceId,
        actorUserId: actor.userId,
        action: AuditAction.AgentGrantRevoke,
        targetType: AuditTarget.AgentGrant,
        targetId: current.id,
        targetLabel: current.name,
      });
    });

    this.revocations.revoke({
      kind: RevocationKind.AgentGrant,
      workspaceId: actor.workspaceId,
      grantId,
    });
  }

  /** 원시 Bearer 토큰을 검증해 MCP 요청 주체를 확정한다 */
  async authenticateBearer(rawToken: string): Promise<McpPrincipal> {
    const trimmed = rawToken.trim();
    if (trimmed.length === 0) {
      throw tokenInvalid();
    }
    const tokenHash = sha256Hex(trimmed);
    const workspaceId = await this.db.agentGrantWorkspace(tokenHash);
    if (workspaceId === null) {
      throw tokenInvalid();
    }
    const tenant = this.db.tenant(workspaceId);
    const row = await tenant.agentGrant.findUnique({
      where: { tokenHash },
      include: {
        workspace: { select: { id: true, slug: true, name: true } },
        member: {
          select: {
            role: true,
            user: { select: { name: true, email: true } },
          },
        },
      },
    });
    if (!row) {
      throw tokenInvalid();
    }
    if (row.revokedAt !== null) {
      throw tokenRevoked();
    }
    if (row.expiresAt.getTime() <= Date.now()) {
      throw tokenExpired();
    }
    this.touchLastUsed(tenant, row.id, row.lastUsedAt);
    return toPrincipal(row);
  }

  private touchLastUsed(
    tenant: ReturnType<Database['tenant']>,
    grantId: string,
    lastUsedAt: Date | null,
  ): void {
    const now = Date.now();
    if (
      lastUsedAt === null ||
      now - lastUsedAt.getTime() > LAST_USED_UPDATE_INTERVAL_MS
    ) {
      void tenant.agentGrant
        .update({
          where: { id: grantId },
          data: { lastUsedAt: new Date(now) },
        })
        .catch(() => undefined);
    }
  }
}

interface GrantWithMember extends AgentGrantRow {
  workspace: { id: string; slug: string; name: string };
  member: {
    role: McpPrincipal['actor']['role'];
    user: { name: string; email: string };
  };
}

function toPrincipal(row: GrantWithMember): McpPrincipal {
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
    grantType: AgentGrantType.parse(row.grantType),
    clientName: row.clientName,
    scopes: new Set(row.scopes.map((scope) => AgentScope.parse(scope))),
    projectIds: new Set(row.projectIds),
  };
}
