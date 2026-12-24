import { Inject, Injectable } from '@nestjs/common';
import {
  AgentGrantType,
  type AgentGrantProjectRef,
  type AgentGrantSummary,
  AuditAction,
  type CreateAgentGrantInput,
  type CreatedAgentGrant,
  MCP_PATH,
  type MyAgentGrantSummary,
} from '@polaris/schema';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { notFoundError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import { RevocationBus, RevocationKind } from '@/infra/realtime/index.ts';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import {
  toGrantSummary,
  tokenExpired,
  tokenInvalid,
  tokenRevoked,
  toMcpPrincipal,
} from '@/modules/agent-grant/agent-grant-helpers.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const PAT_PREFIX = 'pat_';
const MS_PER_DAY = 86_400_000;
const LAST_USED_UPDATE_INTERVAL_MS = 60_000;

/** 에이전트 위임 자격(PAT · OAuth 2.1 공통) 발급 · 목록 · 폐기 · Bearer 검증 */
@Injectable()
export class AgentGrantService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly revocations: RevocationBus;
  private readonly mcpResource: string;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(RevocationBus) revocations: RevocationBus,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN'>,
  ) {
    this.db = db;
    this.access = access;
    this.revocations = revocations;
    this.mcpResource = `${env.APP_ORIGIN.replace(/\/$/, '')}${MCP_PATH}`;
  }

  async listMine(userId: string, ws: string): Promise<AgentGrantSummary[]> {
    const actor = await this.access.actorFor(ws, userId);
    const rows = await this.db.tenant(actor.workspaceId).agentGrant.findMany({
      where: { userId: actor.userId, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toGrantSummary);
  }

  async listAllMine(userId: string): Promise<MyAgentGrantSummary[]> {
    const rows = await this.db.myAgentGrants(userId);
    const projectMap = await this.loadProjectRefs(rows);
    return rows.map((row) => ({
      ...toGrantSummary(row),
      workspace: row.workspace,
      projects: row.projectIds
        .map((id) => projectMap.get(id))
        .filter((ref): ref is AgentGrantProjectRef => ref !== undefined),
    }));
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
            where: { id: { in: input.projectIds }, deletedAt: null },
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

    return { grant: toGrantSummary(row), token: rawToken };
  }

  async revokeMine(userId: string, ws: string, grantId: string): Promise<void> {
    const actor = await this.access.actorFor(ws, userId);
    await this.revokeGrantInWorkspace(actor.workspaceId, actor.userId, grantId);
  }

  async revokeByIdForUser(userId: string, grantId: string): Promise<void> {
    const workspaceId = await this.db.myAgentGrantWorkspace(userId, grantId);
    if (workspaceId === null) {
      throw notFoundError('토큰을 찾을 수 없습니다.');
    }
    await this.revokeGrantInWorkspace(workspaceId, userId, grantId);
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
    if (
      row.resource !== null &&
      row.resource.replace(/\/$/, '') !== this.mcpResource
    ) {
      throw tokenInvalid();
    }
    this.touchLastUsed(tenant, row.id, row.lastUsedAt);
    return toMcpPrincipal(row);
  }

  private async revokeGrantInWorkspace(
    workspaceId: string,
    userId: string,
    grantId: string,
  ): Promise<void> {
    const revokedIds = await this.db
      .tenant(workspaceId)
      .$transaction(async (tx) => {
        const current = await tx.agentGrant.findFirst({
          where: { id: grantId, userId, revokedAt: null },
        });
        if (!current) {
          throw notFoundError('토큰을 찾을 수 없습니다.');
        }
        const now = new Date();
        const where = current.refreshFamilyId
          ? { refreshFamilyId: current.refreshFamilyId, revokedAt: null }
          : { id: current.id, revokedAt: null };
        const targets = await tx.agentGrant.findMany({
          where,
          select: { id: true },
        });
        await tx.agentGrant.updateMany({ where, data: { revokedAt: now } });
        await recordAudit(tx, {
          workspaceId,
          actorUserId: userId,
          action: AuditAction.AgentGrantRevoke,
          targetType: AuditTarget.AgentGrant,
          targetId: current.id,
          targetLabel: current.name,
        });
        return targets.map((item) => item.id);
      });

    for (const id of revokedIds) {
      this.revocations.revoke({
        kind: RevocationKind.AgentGrant,
        workspaceId,
        grantId: id,
      });
    }
  }

  private async loadProjectRefs(
    rows: readonly { workspaceId: string; projectIds: string[] }[],
  ): Promise<Map<string, AgentGrantProjectRef>> {
    const byWs = new Map<string, Set<string>>();
    for (const row of rows) {
      if (row.projectIds.length === 0) {
        continue;
      }
      const set = byWs.get(row.workspaceId) ?? new Set<string>();
      for (const id of row.projectIds) {
        set.add(id);
      }
      byWs.set(row.workspaceId, set);
    }
    const result = new Map<string, AgentGrantProjectRef>();
    for (const [workspaceId, ids] of byWs) {
      const projects = await this.db.tenant(workspaceId).project.findMany({
        where: { id: { in: [...ids] }, deletedAt: null },
        select: { id: true, key: true, name: true },
      });
      for (const project of projects) {
        result.set(project.id, project);
      }
    }
    return result;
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
        .update({ where: { id: grantId }, data: { lastUsedAt: new Date(now) } })
        .catch(() => undefined);
    }
  }
}
