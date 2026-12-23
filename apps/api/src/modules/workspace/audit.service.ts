import { Inject, Injectable } from '@nestjs/common';
import type { AuditAction, AuditList, AuditLogQuery } from '@polaris/schema';
import {
  decodePageCursor,
  encodePageCursor,
} from '@/common/http/page-cursor.ts';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** 커서 행 자신은 건너뛴다 */
const SKIP_CURSOR_ROW = 1;

/** 감사 기록 대상 종류 */
export const AuditTarget = {
  Member: 'member',
  Invite: 'invite',
  Workspace: 'workspace',
  PlanningApprover: 'planning_approver',
  Version: 'version',
  Repository: 'repository',
  AgentGrant: 'agent_grant',
} as const;

export interface AuditRecord {
  workspaceId: string;
  actorUserId: string | null;
  action: AuditAction;
  targetType: string;
  targetId: string | null;
  targetLabel: string;
  metadata?: Record<string, string | number | null>;
}

/** 감사 로그를 남긴다(B-7). 바꾸는 쓰기와 같은 트랜잭션 클라이언트로 부른다 */
export async function recordAudit(
  client: Pick<TenantClient, 'auditLog'>,
  entry: AuditRecord,
): Promise<void> {
  await client.auditLog.create({
    data: { ...entry, metadata: entry.metadata ?? {} },
  });
}

/** 감사 로그 조회 (B-7) */
@Injectable()
export class AuditService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
  ) {
    this.db = db;
    this.access = access;
  }

  /** 최신순. 커서 비교는 Prisma cursor(커서 행의 정렬 키를 DB가 읽음)로 한다 */
  async list(
    userId: string,
    ws: string,
    query: AuditLogQuery,
  ): Promise<AuditList> {
    const { workspaceId } = await this.access.authorize(
      ws,
      userId,
      'audit.read',
    );
    const cursorId =
      query.cursor === undefined ? undefined : decodePageCursor(query.cursor);
    const rows = await this.db.tenant(workspaceId).auditLog.findMany({
      where: {
        actorUserId: query.actor,
        action: query.action,
        createdAt: { gte: query.from, lt: query.to },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(cursorId !== undefined && {
        cursor: { workspaceId_id: { workspaceId, id: cursorId } },
        skip: SKIP_CURSOR_ROW,
      }),
      include: { actor: { select: { name: true } } },
    });
    const page = rows.slice(0, query.limit);
    const last = page.at(-1);
    return {
      items: page.map((row) => ({
        id: row.id,
        at: row.createdAt.toISOString(),
        actorName: row.actor?.name ?? null,
        action: row.action,
        targetLabel: row.targetLabel,
      })),
      nextCursor:
        rows.length > query.limit && last ? encodePageCursor(last.id) : null,
    };
  }
}
