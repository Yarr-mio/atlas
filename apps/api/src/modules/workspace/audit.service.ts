import { Inject, Injectable } from '@nestjs/common';
import {
  AgentGrantType,
  AuditAction,
  type AuditList,
  type AuditLogQuery,
} from '@polaris/schema';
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
  McpTool: 'mcp_tool',
} as const;

const LABEL_SEPARATOR = ' · ';

export interface AuditRecord {
  workspaceId: string;
  actorUserId: string | null;
  action: AuditAction;
  targetType: string;
  targetId: string | null;
  targetLabel: string;
  /** 사람이 에이전트를 거쳐 했으면 그 에이전트 이름 */
  viaClient?: string | null;
  metadata?: Record<string, string | number | null>;
}

/** 성공한 MCP 쓰기 도구 호출 하나 */
export interface AgentWriteRecord {
  workspaceId: string;
  userId: string;
  grantId: string;
  tool: string;
  /** 대상의 키 · 번호 · ID만. 제목 · 본문 같은 내용은 넣지 않는다 */
  refs: Readonly<Record<string, string | number>>;
}

/** 문서 이력의 "via" 이름과 같은 규칙: PAT는 사람이 붙인 이름, OAuth는 앱 이름 */
function viaNameOf(grant: {
  grantType: string;
  name: string;
  clientName: string | null;
}): string {
  return grant.grantType === AgentGrantType.enum.pat
    ? grant.name
    : (grant.clientName ?? grant.name);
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

  /**
   * 에이전트 쓰기를 남긴다. 도메인 쓰기가 커밋된 뒤에 따로 남기므로 부르는 쪽이 실패를 처리한다.
   * 연결을 끊은 뒤에도 읽을 수 있게 에이전트 이름을 그때의 값으로 적는다
   */
  async recordAgentWrite(entry: AgentWriteRecord): Promise<void> {
    const client = this.db.tenant(entry.workspaceId);
    const viaClient = await this.agentName(entry.workspaceId, entry.grantId);
    await recordAudit(client, {
      workspaceId: entry.workspaceId,
      actorUserId: entry.userId,
      viaClient,
      action: AuditAction.AgentWrite,
      targetType: AuditTarget.McpTool,
      targetId: null,
      targetLabel: [viaClient, entry.tool, entry.refs['projectKey']]
        .filter((part) => part !== null && part !== undefined)
        .join(LABEL_SEPARATOR),
      metadata: { tool: entry.tool, grantId: entry.grantId, ...entry.refs },
    });
  }

  /** 기록에 표시하는 에이전트 이름, 연결이 없으면 null */
  async agentName(
    workspaceId: string,
    grantId: string,
  ): Promise<string | null> {
    const grant = await this.db.tenant(workspaceId).agentGrant.findFirst({
      where: { id: grantId },
      select: { grantType: true, name: true, clientName: true },
    });
    return grant ? viaNameOf(grant) : null;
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
