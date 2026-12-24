import { Inject, Injectable } from '@nestjs/common';
import {
  type AssignQaBugInput,
  type CommentQaBugInput,
  type FixQaBugInput,
  type HoldQaBugInput,
  type NeedsReproQaBugInput,
  type QaBugAssigneeOption,
  type QaBugDetail,
  type QaBugParam,
  QaBugStatus,
  type ReassignQaBugInput,
  type ReverifyQaBugInput,
  SseOp,
  type StartFixQaBugInput,
} from '@polaris/schema';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { qaBugChanged, qaCaseChanged } from '@/infra/realtime/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import {
  flowActor,
  QaBugDetailSupport,
} from '@/modules/qa-case/qa-bug-detail-support.ts';
import { toQaBugDetail } from '@/modules/qa-case/qa-bug-detail-view.ts';
import {
  commentBug,
  fixBug,
  noteMissingTc,
  reverifyBug,
} from '@/modules/qa-case/qa-bug-fix.ts';
import {
  assignBug,
  type FlowActor,
  type FlowTx,
  needsReproBug,
  startFixBug,
} from '@/modules/qa-case/qa-bug-flow.ts';
import { bugNotFound } from '@/modules/qa-case/qa-bug-guard.ts';
import { holdBug, reopenBug } from '@/modules/qa-case/qa-bug-hold.ts';
import { inboxChanges } from '@/modules/qa-case/qa-bug-inbox.ts';
import { reassignBug } from '@/modules/qa-case/qa-bug-reassign.ts';
import { markLinkedTcPass } from '@/modules/qa-case/qa-bug-tc-pass.ts';
import { BUG_DETAIL_INCLUDE } from '@/modules/qa-case/qa-bug-view.ts';
import type { WriteTx } from '@/modules/qa-case/qa-bug-write.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

const FIX_STATUSES = [
  QaBugStatus.enum.awaiting_fix,
  QaBugStatus.enum.fixing,
] as const;

/** 버그 리포트 상세, 지정, 수정, 재검증, 기록 */
@Injectable()
export class QaBugDetailService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;
  private readonly support: QaBugDetailSupport;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
    @Inject(QaBugDetailSupport) support: QaBugDetailSupport,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
    this.support = support;
  }

  async getBySeq(
    userId: string,
    ws: string,
    projectKey: string,
    seq: number,
  ): Promise<QaBugDetail> {
    const { actor, project } = await this.scope(userId, ws, projectKey);
    return this.readVisible(actor, project.id, userId, { seq });
  }

  async get(
    userId: string,
    ws: string,
    projectKey: string,
    bugId: string,
  ): Promise<QaBugDetail> {
    const { actor, project } = await this.scope(userId, ws, projectKey);
    return this.readVisible(actor, project.id, userId, { id: bugId });
  }

  async assigneeOptions(
    userId: string,
    ws: string,
    projectKey: string,
  ): Promise<QaBugAssigneeOption[]> {
    const { actor, project } = await this.scope(userId, ws, projectKey);
    const tenant = this.tenant(actor);
    const [members, counts] = await Promise.all([
      tenant.workspaceMember.findMany({
        include: { user: { select: { id: true, name: true } } },
        orderBy: { user: { name: 'asc' } },
      }),
      tenant.qaBugReport.groupBy({
        by: ['assigneeId'],
        where: {
          projectId: project.id,
          assigneeId: { not: null },
          status: { in: [...FIX_STATUSES] },
        },
        _count: { _all: true },
      }),
    ]);
    const countOf = new Map(
      counts.map((row) => [row.assigneeId, row._count._all]),
    );
    return members.map((member) => ({
      userId: member.user.id,
      name: member.user.name,
      fixCount: countOf.get(member.user.id) ?? 0,
    }));
  }

  async assign(
    userId: string,
    params: QaBugParam,
    input: AssignQaBugInput,
  ): Promise<QaBugDetail> {
    return this.run(userId, params, (tx, actor) =>
      assignBug(tx, actor, params.bugId, input),
    );
  }

  async reassign(
    userId: string,
    params: QaBugParam,
    input: ReassignQaBugInput,
  ): Promise<QaBugDetail> {
    return this.run(userId, params, (tx, actor) =>
      reassignBug(tx, actor, params.bugId, input),
    );
  }

  async needsRepro(
    userId: string,
    params: QaBugParam,
    input: NeedsReproQaBugInput,
  ): Promise<QaBugDetail> {
    return this.run(userId, params, (tx, actor) =>
      needsReproBug(tx, actor, params.bugId, input),
    );
  }

  async startFix(
    userId: string,
    params: QaBugParam,
    input: StartFixQaBugInput,
  ): Promise<QaBugDetail> {
    return this.run(userId, params, async (tx, actor) => ({
      row: await startFixBug(tx, actor, params.bugId, input),
      recipients: [],
    }));
  }

  async fix(
    userId: string,
    params: QaBugParam,
    input: FixQaBugInput,
  ): Promise<QaBugDetail> {
    return this.run(userId, params, (tx, actor) =>
      fixBug(tx, actor, params.bugId, input),
    );
  }

  async reverify(
    userId: string,
    params: QaBugParam,
    input: ReverifyQaBugInput,
  ): Promise<QaBugDetail> {
    const actorUser = await this.access.authorize(params.ws, userId, 'qa.edit');
    const project = await this.projects.find(actorUser, params.projectKey);
    const flow = flowActor(actorUser, userId, project.id);
    const tenant = this.tenant(actorUser);
    const written = await tenant.$transaction((tx) =>
      reverifyBug(tx as FlowTx, flow, params.bugId, input),
    );
    let row = written.row;
    const caseIds: string[] = [];
    if (written.passed) {
      const marked = await markLinkedTcPass(this.support.live, {
        workspaceId: actorUser.workspaceId,
        projectId: project.id,
        userId,
        links: row.links,
      });
      caseIds.push(...marked.updatedCaseIds);
      if (marked.missing) {
        row = await tenant.$transaction((tx) =>
          noteMissingTc(tx as FlowTx, flow, params.bugId),
        );
      }
    }
    this.publish(actorUser, {
      projectId: project.id,
      bugId: params.bugId,
      recipients: written.recipients,
      caseIds,
    });
    return toQaBugDetail(tenant, project.id, row);
  }

  async hold(
    userId: string,
    params: QaBugParam,
    input: HoldQaBugInput,
  ): Promise<QaBugDetail> {
    return this.run(userId, params, (tx, actor) =>
      holdBug(tx, actor, params.bugId, input),
    );
  }

  async reopen(userId: string, params: QaBugParam): Promise<QaBugDetail> {
    return this.run(userId, params, (tx, actor) =>
      reopenBug(tx, actor, params.bugId),
    );
  }

  async comment(
    userId: string,
    params: QaBugParam,
    input: CommentQaBugInput,
  ): Promise<QaBugDetail> {
    return this.run(userId, params, (tx, actor) =>
      commentBug(tx, actor, params.bugId, input),
    );
  }

  /** 권한 확인, 한 트랜잭션 쓰기, 커밋 뒤 실시간 알림 */
  async run(
    userId: string,
    params: QaBugParam,
    write: (
      tx: WriteTx,
      actor: FlowActor,
    ) => Promise<{
      row: Parameters<typeof toQaBugDetail>[2];
      recipients: string[];
    }>,
  ): Promise<QaBugDetail> {
    const actorUser = await this.access.authorize(params.ws, userId, 'qa.edit');
    const project = await this.projects.find(actorUser, params.projectKey);
    const tenant = this.tenant(actorUser);
    const written = await tenant.$transaction((tx) =>
      write(tx as WriteTx, flowActor(actorUser, userId, project.id)),
    );
    this.publish(actorUser, {
      projectId: project.id,
      bugId: written.row.id,
      recipients: written.recipients,
      caseIds: [],
    });
    return toQaBugDetail(tenant, project.id, written.row);
  }

  private async readVisible(
    actor: WorkspaceActor,
    projectId: string,
    userId: string,
    where: { id: string } | { seq: number },
  ): Promise<QaBugDetail> {
    const tenant = this.tenant(actor);
    const row = await tenant.qaBugReport.findFirst({
      where: { ...where, projectId },
      include: BUG_DETAIL_INCLUDE,
    });
    if (
      !row ||
      (row.status === QaBugStatus.enum.drafting && row.createdBy !== userId)
    ) {
      throw bugNotFound();
    }
    return toQaBugDetail(tenant, projectId, row);
  }

  private async scope(userId: string, ws: string, projectKey: string) {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    return { actor, project };
  }

  private publish(
    actor: WorkspaceActor,
    change: {
      projectId: string;
      bugId: string;
      recipients: readonly string[];
      caseIds: readonly string[];
    },
  ): void {
    this.support.events.publish(
      actor.workspaceId,
      qaBugChanged(change.projectId, change.bugId, SseOp.enum.updated),
    );
    for (const item of inboxChanges(change.recipients)) {
      this.support.events.publish(actor.workspaceId, item);
    }
    for (const qaCaseId of change.caseIds) {
      this.support.events.publish(
        actor.workspaceId,
        qaCaseChanged(change.projectId, qaCaseId, SseOp.enum.updated),
      );
    }
  }

  private tenant(actor: WorkspaceActor): TenantClient {
    return this.db.tenant(actor.workspaceId);
  }
}
