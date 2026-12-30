import { Inject, Injectable } from '@nestjs/common';
import {
  type CreateQaBugInput,
  type PatchQaBugInput,
  QaBugLinkKind,
  QaBugListFilter,
  type QaBugListQuery,
  type QaBugParam,
  type QaBugReport,
  QaBugStatus,
  SseOp,
  type UpdateQaBugInput,
} from '@polaris/schema';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { qaBugChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { insertBug } from '@/modules/qa-case/qa-bug-create.ts';
import { flowActor } from '@/modules/qa-case/qa-bug-detail-support.ts';
import {
  type DraftWritten,
  patchDraft,
  submitDraft,
  writeDraft,
} from '@/modules/qa-case/qa-bug-draft.ts';
import type { FlowActor } from '@/modules/qa-case/qa-bug-flow.ts';
import { assertInputKind } from '@/modules/qa-case/qa-bug-guard.ts';
import { inboxChanges } from '@/modules/qa-case/qa-bug-inbox.ts';
import { BUG_INCLUDE, toQaBugReport } from '@/modules/qa-case/qa-bug-view.ts';
import type { QaTcWorkbookCache } from '@/modules/qa-case/qa-bug-tc-cache.ts';
import {
  assertSubmitReady,
  type WriteTx,
} from '@/modules/qa-case/qa-bug-write.ts';
import { OPEN_BUG } from '@/modules/qa-case/qa-case-bugs.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

interface EditScope {
  actor: WorkspaceActor;
  flow: FlowActor;
}

function listWhere(projectId: string, userId: string, query: QaBugListQuery) {
  return {
    projectId,
    ...(query.qaCaseId === undefined ? {} : { qaCaseId: query.qaCaseId }),
    ...(query.assigneeId === undefined ? {} : { assigneeId: query.assigneeId }),
    ...(query.tcRowId === undefined
      ? {}
      : {
          links: {
            some: { kind: QaBugLinkKind.enum.tc, rowId: query.tcRowId },
          },
        }),
    ...(query.status === undefined ? {} : { status: query.status }),
    ...(query.filter === QaBugListFilter.enum.open && query.status === undefined
      ? OPEN_BUG
      : {}),
    OR: [{ status: { not: QaBugStatus.enum.drafting } }, { createdBy: userId }],
  };
}

/** 버그 리포트 목록, 조회, 작성과 올리기, 원본 PostgreSQL */
@Injectable()
export class QaBugService {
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
    ws: string,
    projectKey: string,
    query: QaBugListQuery,
  ): Promise<QaBugReport[]> {
    const { actor, project } = await this.scope(userId, ws, projectKey);
    const tenant = this.tenant(actor);
    const rows = await tenant.qaBugReport.findMany({
      where: listWhere(project.id, userId, query),
      include: BUG_INCLUDE,
      orderBy: { seq: 'desc' },
    });
    const tcCache: QaTcWorkbookCache = new Map();
    const items: QaBugReport[] = [];
    for (const row of rows) {
      items.push(await toQaBugReport(tenant, project.id, row, tcCache));
    }
    return items;
  }

  /** DB skip/take 페이지네이션 + 요청 단위 TC 워크북 캐시로 필요한 행만 변환한다 */
  async listPage(
    userId: string,
    target: { ws: string; projectKey: string },
    query: QaBugListQuery,
    page: { offset: number; limit: number },
  ): Promise<{ total: number; items: QaBugReport[] }> {
    const { actor, project } = await this.scope(
      userId,
      target.ws,
      target.projectKey,
    );
    const tenant = this.tenant(actor);
    const where = listWhere(project.id, userId, query);
    const [total, rows] = await Promise.all([
      tenant.qaBugReport.count({ where }),
      tenant.qaBugReport.findMany({
        where,
        include: BUG_INCLUDE,
        orderBy: { seq: 'desc' },
        skip: page.offset,
        take: page.limit,
      }),
    ]);
    const tcCache: QaTcWorkbookCache = new Map();
    const items: QaBugReport[] = [];
    for (const row of rows) {
      items.push(await toQaBugReport(tenant, project.id, row, tcCache));
    }
    return { total, items };
  }

  async create(
    userId: string,
    ws: string,
    projectKey: string,
    input: CreateQaBugInput,
  ): Promise<QaBugReport> {
    const actor = await this.access.authorize(ws, userId, 'qa.create');
    const project = await this.projects.find(actor, projectKey);
    assertInputKind(input.kind);
    assertSubmitReady(input);
    const tenant = this.tenant(actor);
    const written = await tenant.$transaction((tx) =>
      insertBug(tx, { actor, projectId: project.id, userId, input }),
    );
    this.publish(actor, project.id, written.row.id, SseOp.enum.created);
    this.publishInbox(actor, written.recipients);
    return toQaBugReport(tenant, project.id, written.row);
  }

  async update(
    userId: string,
    params: QaBugParam,
    input: UpdateQaBugInput,
  ): Promise<QaBugReport> {
    const scope = await this.editScope(userId, params);
    assertSubmitReady(input);
    return this.saveDraft(scope, (tx, actor) =>
      writeDraft(tx, actor, params.bugId, input),
    );
  }

  /** 보낸 칸만 바꾸는 초안 수정 */
  async patchDraft(
    userId: string,
    params: QaBugParam,
    patch: PatchQaBugInput,
  ): Promise<QaBugReport> {
    return this.saveDraft(await this.editScope(userId, params), (tx, actor) =>
      patchDraft(tx, actor, params.bugId, patch),
    );
  }

  /** 저장된 초안 그대로 올리기 */
  async submitDraft(
    userId: string,
    params: QaBugParam,
    via: string,
  ): Promise<QaBugReport> {
    return this.saveDraft(
      await this.editScope(userId, params, via),
      (tx, actor) => submitDraft(tx, actor, params.bugId),
    );
  }

  private async editScope(
    userId: string,
    params: QaBugParam,
    via: string | null = null,
  ): Promise<EditScope> {
    const actor = await this.access.authorize(params.ws, userId, 'qa.edit');
    const project = await this.projects.find(actor, params.projectKey);
    return { actor, flow: flowActor(actor, userId, project.id, via) };
  }

  private async saveDraft(
    { actor, flow }: EditScope,
    write: (tx: WriteTx, flow: FlowActor) => Promise<DraftWritten>,
  ): Promise<QaBugReport> {
    const tenant = this.tenant(actor);
    const { row, recipients } = await tenant.$transaction((tx) =>
      write(tx, flow),
    );
    this.publish(actor, flow.projectId, row.id, SseOp.enum.updated);
    this.publishInbox(actor, recipients);
    return toQaBugReport(tenant, flow.projectId, row);
  }

  private async scope(userId: string, ws: string, projectKey: string) {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    return { actor, project };
  }

  private publish(
    actor: WorkspaceActor,
    projectId: string,
    bugId: string,
    op: typeof SseOp.enum.created | typeof SseOp.enum.updated,
  ): void {
    this.events.publish(actor.workspaceId, qaBugChanged(projectId, bugId, op));
  }

  private publishInbox(
    actor: WorkspaceActor,
    recipients: readonly string[],
  ): void {
    for (const change of inboxChanges(recipients)) {
      this.events.publish(actor.workspaceId, change);
    }
  }

  private tenant(actor: WorkspaceActor): TenantClient {
    return this.db.tenant(actor.workspaceId);
  }
}
