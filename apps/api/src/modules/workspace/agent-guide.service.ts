import { Inject, Injectable } from '@nestjs/common';
import {
  type AgentGuide,
  AuditAction,
  SseEntity,
  SseOp,
} from '@polaris/schema';
import { Database } from '@/infra/prisma/index.ts';
import { auditLogAdded, RealtimeBus } from '@/infra/realtime/index.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** 팀 에이전트 지침 (F06, MCP M-6): 팀원 읽기, owner · admin 저장 */
@Injectable()
export class AgentGuideService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.db = db;
    this.access = access;
    this.events = events;
  }

  async get(userId: string, ws: string): Promise<AgentGuide> {
    const actor = await this.access.actorFor(ws, userId);
    return this.read(actor.workspaceId);
  }

  /** 이전 내용은 감사 로그 metadata에 남긴다 */
  async update(
    userId: string,
    ws: string,
    content: string,
  ): Promise<AgentGuide> {
    const actor = await this.access.authorize(ws, userId, 'workspace.settings');
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      const before = await tx.workspace.findUniqueOrThrow({
        where: { id: actor.workspaceId },
        select: { agentGuide: true },
      });
      await tx.workspace.update({
        where: { id: actor.workspaceId },
        data: {
          agentGuide: content,
          agentGuideUpdatedBy: actor.userId,
          agentGuideUpdatedAt: new Date(),
        },
      });
      await recordAudit(tx, {
        workspaceId: actor.workspaceId,
        actorUserId: actor.userId,
        action: AuditAction.AgentGuideUpdate,
        targetType: AuditTarget.Workspace,
        targetId: actor.workspaceId,
        targetLabel: actor.name,
        metadata: { previous: before.agentGuide },
      });
    });
    this.events.publish(
      actor.workspaceId,
      {
        entity: SseEntity.enum.workspace_agent_guide,
        op: SseOp.enum.updated,
        id: actor.workspaceId,
      },
      auditLogAdded(actor.workspaceId),
    );
    return this.read(actor.workspaceId);
  }

  private async read(workspaceId: string): Promise<AgentGuide> {
    const workspace = await this.db.global.workspace.findUniqueOrThrow({
      where: { id: workspaceId },
      select: {
        agentGuide: true,
        agentGuideUpdatedAt: true,
        agentGuideEditor: { select: { name: true } },
      },
    });
    return {
      content: workspace.agentGuide ?? '',
      updatedBy: workspace.agentGuideEditor?.name ?? null,
      updatedAt: workspace.agentGuideUpdatedAt?.toISOString() ?? null,
    };
  }
}
