import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type CreateQaCaseInput,
  ErrorCode,
  type QaCase,
  type QaCaseListItem,
  type QaCaseListQuery,
  type QaCaseParam,
  SseOp,
  type UpdateQaCaseInput,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  Database,
  lockQaCase,
  type TenantClient,
} from '@/infra/prisma/index.ts';
import { qaCaseChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import {
  inboxChanges,
  notifyQaAssigned,
} from '@/modules/qa-case/qa-case-inbox.ts';
import { openBugCounts } from '@/modules/qa-case/qa-case-bugs.ts';
import {
  replaceTargets,
  resolveTargetIds,
} from '@/modules/qa-case/qa-case-targets.ts';
import {
  CASE_INCLUDE,
  type QaCaseRow,
  toQaCase,
} from '@/modules/qa-case/qa-case-view.ts';
import {
  assertStatusChange,
  insertCase,
  writeCase,
} from '@/modules/qa-case/qa-case-write.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

const QA_CASE_NOT_FOUND = 'QA 건을 찾을 수 없습니다.';
const ASSIGNEE_NOT_MEMBER = '담당자는 같은 팀 멤버여야 합니다.';

function qaCaseNotFound(): AppError {
  return notFoundError(QA_CASE_NOT_FOUND);
}

function assigneeNotMember(): AppError {
  return new AppError(
    ErrorCode.QaAssigneeNotMember,
    HttpStatus.BAD_REQUEST,
    ASSIGNEE_NOT_MEMBER,
  );
}

/** 저장 전에 없던 담당자, 담당을 바꾸지 않는 수정이면 빈 목록 */
function addedAssigneeIds(
  current: readonly { userId: string }[],
  next: readonly string[] = [],
): string[] {
  const before = new Set(current.map((row) => row.userId));
  return next.filter((id) => !before.has(id));
}

/** QA 건 목록/생성/상세/수정이며 원본은 PostgreSQL이고 MCP도 이 서비스를 부름 */
@Injectable()
export class QaCaseService {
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
    query: QaCaseListQuery,
  ): Promise<QaCaseListItem[]> {
    const { actor, project } = await this.scope(userId, ws, projectKey);
    const tenant = this.tenant(actor);
    const rows = await tenant.qaCase.findMany({
      where: {
        projectId: project.id,
        ...(query.status === undefined ? {} : { status: query.status }),
        ...(query.assigneeId === undefined
          ? {}
          : { assignees: { some: { userId: query.assigneeId } } }),
      },
      include: CASE_INCLUDE,
      orderBy: { seq: 'desc' },
    });
    const counts = await openBugCounts(tenant, project.id);
    return rows.map((row) => ({
      ...toQaCase(row),
      openBugCount: counts.get(row.id) ?? 0,
    }));
  }

  async create(
    userId: string,
    ws: string,
    projectKey: string,
    input: CreateQaCaseInput,
  ): Promise<QaCase> {
    const actor = await this.access.authorize(ws, userId, 'qa.create');
    const project = await this.projects.find(actor, projectKey);
    await this.assertAssignees(actor, input.assigneeIds);
    const written = await this.tenant(actor).$transaction(async (tx) => {
      const targetIds = await resolveTargetIds(
        tx,
        project.id,
        input.targets ?? [],
      );
      const created = await insertCase(tx, {
        actor,
        projectId: project.id,
        userId,
        input,
      });
      await replaceTargets(tx, actor.workspaceId, created.id, targetIds);
      const inboxRecipients = await notifyQaAssigned(tx, {
        workspaceId: actor.workspaceId,
        qaCaseId: created.id,
        actorId: userId,
        assigneeIds: input.assigneeIds,
      });
      const row = await tx.qaCase.findFirstOrThrow({
        where: { id: created.id, projectId: project.id },
        include: CASE_INCLUDE,
      });
      return { row, inboxRecipients };
    });
    this.publish(actor, {
      projectId: project.id,
      qaCaseId: written.row.id,
      op: SseOp.enum.created,
      inboxRecipients: written.inboxRecipients,
    });
    return toQaCase(written.row);
  }

  async get(userId: string, params: QaCaseParam): Promise<QaCase> {
    const { actor, project } = await this.scope(
      userId,
      params.ws,
      params.projectKey,
    );
    return toQaCase(
      await this.findCase(actor, project.id, { id: params.qaCaseId }),
    );
  }

  async getBySeq(
    userId: string,
    ws: string,
    projectKey: string,
    seq: number,
  ): Promise<QaCase> {
    const { actor, project } = await this.scope(userId, ws, projectKey);
    return toQaCase(await this.findCase(actor, project.id, { seq }));
  }

  async update(
    userId: string,
    params: QaCaseParam,
    input: UpdateQaCaseInput,
  ): Promise<QaCase> {
    const actor = await this.access.authorize(params.ws, userId, 'qa.edit');
    const project = await this.projects.find(actor, params.projectKey);
    if (input.assigneeIds !== undefined) {
      await this.assertAssignees(actor, input.assigneeIds);
    }
    const written = await this.tenant(actor).$transaction(async (tx) => {
      await lockQaCase(tx, actor.workspaceId, params.qaCaseId);
      const current = await tx.qaCase.findFirst({
        where: { id: params.qaCaseId, projectId: project.id },
        include: { assignees: { select: { userId: true } } },
      });
      if (!current) {
        throw qaCaseNotFound();
      }
      assertStatusChange(userId, current, input);
      await writeCase(tx, {
        workspaceId: actor.workspaceId,
        projectId: project.id,
        qaCaseId: current.id,
        input,
      });
      const inboxRecipients = await notifyQaAssigned(tx, {
        workspaceId: actor.workspaceId,
        qaCaseId: current.id,
        actorId: userId,
        assigneeIds: addedAssigneeIds(current.assignees, input.assigneeIds),
      });
      const row = await tx.qaCase.findFirstOrThrow({
        where: { id: current.id, projectId: project.id },
        include: CASE_INCLUDE,
      });
      return { row, inboxRecipients };
    });
    this.publish(actor, {
      projectId: project.id,
      qaCaseId: written.row.id,
      op: SseOp.enum.updated,
      inboxRecipients: written.inboxRecipients,
    });
    return toQaCase(written.row);
  }

  private async scope(userId: string, ws: string, projectKey: string) {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    return { actor, project };
  }

  private async findCase(
    actor: WorkspaceActor,
    projectId: string,
    where: { id: string } | { seq: number },
  ): Promise<QaCaseRow> {
    const row = await this.tenant(actor).qaCase.findFirst({
      where: { ...where, projectId },
      include: CASE_INCLUDE,
    });
    if (!row) {
      throw qaCaseNotFound();
    }
    return row;
  }

  private async assertAssignees(
    actor: WorkspaceActor,
    assigneeIds: readonly string[],
  ): Promise<void> {
    const members = await this.tenant(actor).workspaceMember.findMany({
      where: { userId: { in: [...assigneeIds] } },
      select: { userId: true },
    });
    if (members.length !== assigneeIds.length) {
      throw assigneeNotMember();
    }
  }

  private publish(
    actor: WorkspaceActor,
    args: {
      projectId: string;
      qaCaseId: string;
      op: SseOp;
      inboxRecipients?: readonly string[];
    },
  ): void {
    this.events.publish(
      actor.workspaceId,
      qaCaseChanged(
        args.projectId,
        args.qaCaseId,
        args.op === SseOp.enum.created
          ? SseOp.enum.created
          : SseOp.enum.updated,
      ),
      ...inboxChanges(args.inboxRecipients ?? []),
    );
  }

  private tenant(actor: WorkspaceActor): TenantClient {
    return this.db.tenant(actor.workspaceId);
  }
}
