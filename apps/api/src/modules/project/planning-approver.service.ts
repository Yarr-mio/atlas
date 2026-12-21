import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  AuditAction,
  ErrorCode,
  type PlanningApprover,
  type PlanningApproverParam,
  type ProjectParam,
  SseOp,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import {
  auditLogAdded,
  planningApproverChanged,
  RealtimeBus,
} from '@/infra/realtime/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';
import {
  type WorkspaceActor,
  WorkspaceAccess,
} from '@/modules/workspace/workspace-access.service.ts';

const NOT_MEMBER = '팀원만 기획 문서 승인자로 지정할 수 있습니다.';

interface ApproverChange {
  actor: WorkspaceActor;
  projectId: string;
  projectKey: string;
  userId: string;
  name: string;
  action: AuditAction;
}

/** 프로젝트의 기획 문서 승인자(CD-31): 보기 · 지정 · 해제. 바꾸면 감사 로그에 남긴다 */
@Injectable()
export class PlanningApproverService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
    this.events = events;
  }

  async list(
    userId: string,
    { ws, projectKey }: ProjectParam,
  ): Promise<PlanningApprover[]> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const rows = await this.db
      .tenant(actor.workspaceId)
      .projectPlanningApprover.findMany({
        where: { projectId: project.id },
        orderBy: { createdAt: 'asc' },
        select: {
          member: { select: { user: { select: { id: true, name: true } } } },
        },
      });
    return rows.map(({ member }) => member.user);
  }

  /** 승인 판정(version.approve)이 읽는 승인자 id 목록 */
  async approverIds(
    tenant: Pick<TenantClient, 'projectPlanningApprover'>,
    projectId: string,
  ): Promise<string[]> {
    const rows = await tenant.projectPlanningApprover.findMany({
      where: { projectId },
      select: { userId: true },
    });
    return rows.map(({ userId }) => userId);
  }

  /** 팀원이 아니면 400. 이미 승인자면 아무것도 쓰지 않는다 */
  async add(userId: string, params: PlanningApproverParam): Promise<void> {
    const actor = await this.access.authorize(
      params.ws,
      userId,
      'project.manage',
    );
    const project = await this.projects.find(actor, params.projectKey);
    const tenant = this.db.tenant(actor.workspaceId);
    const member = await tenant.workspaceMember.findFirst({
      where: { userId: params.userId },
      select: { user: { select: { name: true } } },
    });
    if (!member) {
      throw new AppError(
        ErrorCode.ProjectApproverNotMember,
        HttpStatus.BAD_REQUEST,
        NOT_MEMBER,
      );
    }
    const change: ApproverChange = {
      actor,
      projectId: project.id,
      projectKey: project.key,
      userId: params.userId,
      name: member.user.name,
      action: AuditAction.PlanningApproverAdd,
    };
    const added = await tenant.$transaction(async (tx) => {
      const { count } = await tx.projectPlanningApprover.createMany({
        data: {
          workspaceId: actor.workspaceId,
          projectId: project.id,
          userId: params.userId,
        },
        skipDuplicates: true,
      });
      if (count > 0) {
        await this.audit(tx, change);
      }
      return count > 0;
    });
    if (added) {
      this.publish(change, SseOp.enum.created);
    }
  }

  /** 승인자가 아니면 아무것도 쓰지 않는다 */
  async remove(userId: string, params: PlanningApproverParam): Promise<void> {
    const actor = await this.access.authorize(
      params.ws,
      userId,
      'project.manage',
    );
    const project = await this.projects.find(actor, params.projectKey);
    const removed = await this.db
      .tenant(actor.workspaceId)
      .$transaction(async (tx) => {
        const row = await tx.projectPlanningApprover.findFirst({
          where: { projectId: project.id, userId: params.userId },
          select: { member: { select: { user: { select: { name: true } } } } },
        });
        if (!row) {
          return null;
        }
        const { count } = await tx.projectPlanningApprover.deleteMany({
          where: { projectId: project.id, userId: params.userId },
        });
        if (count === 0) {
          return null;
        }
        const change: ApproverChange = {
          actor,
          projectId: project.id,
          projectKey: project.key,
          userId: params.userId,
          name: row.member.user.name,
          action: AuditAction.PlanningApproverRemove,
        };
        await this.audit(tx, change);
        return change;
      });
    if (removed) {
      this.publish(removed, SseOp.enum.deleted);
    }
  }

  private async audit(
    tx: Pick<TenantClient, 'auditLog'>,
    change: ApproverChange,
  ): Promise<void> {
    await recordAudit(tx, {
      workspaceId: change.actor.workspaceId,
      actorUserId: change.actor.userId,
      action: change.action,
      targetType: AuditTarget.PlanningApprover,
      targetId: change.userId,
      targetLabel: `${change.projectKey} · ${change.name}`,
      metadata: { projectId: change.projectId },
    });
  }

  private publish(change: ApproverChange, op: SseOp): void {
    this.events.publish(
      change.actor.workspaceId,
      planningApproverChanged(change.projectId, op),
      auditLogAdded(change.actor.workspaceId),
    );
  }
}
