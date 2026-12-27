import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type CreateQaBugInput,
  ErrorCode,
  QaBugIntent,
  QaBugLinkKind,
  QaBugListFilter,
  type QaBugListQuery,
  type QaBugParam,
  type QaBugReport,
  QaBugStatus,
  SseOp,
  type UpdateQaBugInput,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { qaBugChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { insertBug } from '@/modules/qa-case/qa-bug-create.ts';
import { afterSubmit } from '@/modules/qa-case/qa-bug-flow.ts';
import {
  assertInputKind,
  assertWritableKind,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { inboxChanges } from '@/modules/qa-case/qa-bug-inbox.ts';
import { BUG_INCLUDE, toQaBugReport } from '@/modules/qa-case/qa-bug-view.ts';
import type { QaTcWorkbookCache } from '@/modules/qa-case/qa-bug-tc-cache.ts';
import {
  assertSubmitReady,
  assigneeFields,
  commonFields,
  kindFields,
  prepareWrite,
  replaceAttachments,
  replaceLinks,
  writeStatus,
  type WriteTx,
} from '@/modules/qa-case/qa-bug-write.ts';
import { OPEN_BUG } from '@/modules/qa-case/qa-case-bugs.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

const BUG_NOT_FOUND = '버그 리포트를 찾을 수 없습니다.';
const DRAFT_FORBIDDEN = '작성 중인 리포트는 작성자만 고칠 수 있습니다.';

function bugNotFound(): AppError {
  return notFoundError(BUG_NOT_FOUND);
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
    const actor = await this.access.authorize(params.ws, userId, 'qa.edit');
    const project = await this.projects.find(actor, params.projectKey);
    assertSubmitReady(input);
    const tenant = this.tenant(actor);
    const written = await tenant.$transaction(async (tx) => {
      const row = await this.writeDraft(tx, {
        actor,
        projectId: project.id,
        userId,
        bugId: params.bugId,
        input,
      });
      const recipients =
        input.intent === QaBugIntent.enum.submit
          ? await afterSubmit(
              tx,
              {
                workspaceId: actor.workspaceId,
                userId,
                projectId: project.id,
              },
              row.id,
            )
          : [];
      return { row, recipients };
    });
    this.publish(actor, project.id, written.row.id, SseOp.enum.updated);
    this.publishInbox(actor, written.recipients);
    return toQaBugReport(tenant, project.id, written.row);
  }

  private async writeDraft(
    tx: WriteTx,
    args: {
      actor: WorkspaceActor;
      projectId: string;
      userId: string;
      bugId: string;
      input: UpdateQaBugInput;
    },
  ) {
    const current = await tx.qaBugReport.findFirst({
      where: { id: args.bugId, projectId: args.projectId },
    });
    if (!current || current.status !== QaBugStatus.enum.drafting) {
      throw bugNotFound();
    }
    if (current.createdBy !== args.userId) {
      throw new AppError(
        ErrorCode.QaBugDraftForbidden,
        HttpStatus.FORBIDDEN,
        DRAFT_FORBIDDEN,
      );
    }
    assertWritableKind(current.kind);
    assertInputKind(args.input.kind);
    const prepared = await prepareWrite(tx, args.projectId, args.input);
    await tx.qaBugReport.update({
      where: { id: current.id },
      data: {
        ...commonFields(args.input, current.ownerPart),
        status: writeStatus(args.input),
        qaCaseId: args.input.qaCaseId ?? null,
        qaCaseSeq: prepared.seq,
        ...assigneeFields(args.input, args.userId, current.assigneeId),
        ...kindFields(args.input),
      },
    });
    await replaceLinks(tx, args.actor.workspaceId, current.id, prepared.links);
    await replaceAttachments(
      tx,
      args.actor.workspaceId,
      current.id,
      args.input.attachments ?? [],
    );
    return tx.qaBugReport.findFirstOrThrow({
      where: { id: current.id },
      include: BUG_INCLUDE,
    });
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
