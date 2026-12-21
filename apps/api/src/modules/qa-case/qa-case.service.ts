import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type CreateQaCaseInput,
  ErrorCode,
  type QaCase,
  type QaCaseListQuery,
  type QaCaseParam,
  qaCaseKey,
  type QaCaseScale,
  type QaCaseStatus,
  SseOp,
  type UpdateQaCaseInput,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { qaCaseChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

const QA_CASE_NOT_FOUND = 'QA 건을 찾을 수 없습니다.';
const ASSIGNEE_NOT_MEMBER = '담당자는 같은 팀 멤버여야 합니다.';
const PROJECT_NOT_FOUND = '프로젝트를 찾을 수 없습니다.';
const ISO_DATE_LENGTH = 10;

const CASE_INCLUDE = {
  creator: { select: { id: true, name: true } },
  assignees: {
    include: {
      member: { include: { user: { select: { id: true, name: true } } } },
    },
    orderBy: { userId: 'asc' as const },
  },
};

interface QaCaseRow {
  id: string;
  seq: number;
  name: string;
  scale: QaCaseScale;
  status: QaCaseStatus;
  dueOn: Date | null;
  build: string | null;
  refs: string[];
  createdAt: Date;
  updatedAt: Date;
  creator: { id: string; name: string };
  assignees: { member: { user: { id: string; name: string } } }[];
}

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

function dateOnly(value: Date): string {
  return value.toISOString().slice(0, ISO_DATE_LENGTH);
}

function parseDueOn(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  return new Date(`${value}T00:00:00.000Z`);
}

function toQaCase(row: QaCaseRow): QaCase {
  return {
    id: row.id,
    seq: row.seq,
    key: qaCaseKey(row.seq),
    name: row.name,
    scale: row.scale,
    status: row.status,
    dueOn: row.dueOn === null ? null : dateOnly(row.dueOn),
    build: row.build,
    refs: row.refs,
    assignees: row.assignees.map((assignee) => ({
      userId: assignee.member.user.id,
      name: assignee.member.user.name,
    })),
    createdBy: { userId: row.creator.id, name: row.creator.name },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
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
  ): Promise<QaCase[]> {
    const { actor, project } = await this.scope(userId, ws, projectKey);
    const rows = await this.tenant(actor).qaCase.findMany({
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
    return rows.map(toQaCase);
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
    const row = await this.tenant(actor).$transaction(async (tx) => {
      const [numbered] = await tx.project.updateManyAndReturn({
        where: { id: project.id, deletedAt: null },
        data: { qaSeq: { increment: 1 } },
      });
      if (!numbered) {
        throw notFoundError(PROJECT_NOT_FOUND);
      }
      const created = await tx.qaCase.create({
        data: {
          workspaceId: actor.workspaceId,
          projectId: project.id,
          seq: numbered.qaSeq,
          name: input.name,
          scale: input.scale ?? 'full',
          status: 'preparing',
          dueOn: parseDueOn(input.dueOn) ?? null,
          build: input.build ?? null,
          refs: input.refs ?? [],
          createdBy: userId,
        },
      });
      await tx.qaCaseAssignee.createMany({
        data: input.assigneeIds.map((assigneeId) => ({
          workspaceId: actor.workspaceId,
          qaCaseId: created.id,
          userId: assigneeId,
        })),
      });
      return tx.qaCase.findFirstOrThrow({
        where: { id: created.id, projectId: project.id },
        include: CASE_INCLUDE,
      });
    });
    this.publish(actor, project.id, row.id, SseOp.enum.created);
    return toQaCase(row);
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
    const row = await this.tenant(actor).$transaction(async (tx) => {
      const current = await tx.qaCase.findFirst({
        where: { id: params.qaCaseId, projectId: project.id },
      });
      if (!current) {
        throw qaCaseNotFound();
      }
      await tx.qaCase.update({
        where: { id: current.id },
        data: {
          ...(input.name === undefined ? {} : { name: input.name }),
          ...(input.scale === undefined ? {} : { scale: input.scale }),
          ...(input.status === undefined ? {} : { status: input.status }),
          ...(input.dueOn === undefined
            ? {}
            : { dueOn: parseDueOn(input.dueOn) ?? null }),
          ...(input.build === undefined ? {} : { build: input.build }),
          ...(input.refs === undefined ? {} : { refs: input.refs }),
        },
      });
      if (input.assigneeIds !== undefined) {
        await tx.qaCaseAssignee.deleteMany({
          where: { qaCaseId: current.id },
        });
        await tx.qaCaseAssignee.createMany({
          data: input.assigneeIds.map((assigneeId) => ({
            workspaceId: actor.workspaceId,
            qaCaseId: current.id,
            userId: assigneeId,
          })),
        });
      }
      return tx.qaCase.findFirstOrThrow({
        where: { id: current.id, projectId: project.id },
        include: CASE_INCLUDE,
      });
    });
    this.publish(actor, project.id, row.id, SseOp.enum.updated);
    return toQaCase(row);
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
    projectId: string,
    qaCaseId: string,
    op: SseOp,
  ): void {
    this.events.publish(
      actor.workspaceId,
      qaCaseChanged(
        projectId,
        qaCaseId,
        op === SseOp.enum.created ? SseOp.enum.created : SseOp.enum.updated,
      ),
    );
  }

  private tenant(actor: WorkspaceActor): TenantClient {
    return this.db.tenant(actor.workspaceId);
  }
}
