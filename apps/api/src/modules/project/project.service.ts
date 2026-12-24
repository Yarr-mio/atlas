import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Actor } from '@polaris/policy';
import {
  type CreateProjectInput,
  ErrorCode,
  PlanningKind,
  PlanningWritePolicy,
  type PlanningDocument,
  type Project,
  SseEntity,
  SseOp,
  type UpdateProjectInput,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  Database,
  onUniqueViolation,
  type Project as ProjectRow,
  type TenantClient,
} from '@/infra/prisma/index.ts';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { ensureFixedDevDocs } from '@/modules/dev-doc/fixed-dev-docs.ts';
import { readProjectSettings } from '@/modules/project/project-settings.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const PLANNING_ORDER: readonly PlanningKind[] = PlanningKind.options;

function toProject(row: ProjectRow): Project {
  const settings = readProjectSettings(row.settings);
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    agentDirectEdit: settings.agentDirectEdit,
    agentPlanningWritePolicy: settings.agentPlanningWritePolicy,
    createdAt: row.createdAt.toISOString(),
  };
}

function keyTaken(): AppError {
  return new AppError(
    ErrorCode.ProjectKeyTaken,
    HttpStatus.CONFLICT,
    '이 팀에서 이미 쓰는 키입니다.',
  );
}

function projectNotFound(): AppError {
  return notFoundError('프로젝트를 찾을 수 없습니다.');
}

async function findLive(
  client: Pick<TenantClient, 'project'>,
  key: string,
): Promise<ProjectRow> {
  const row = await client.project.findFirst({
    where: { key, deletedAt: null },
  });
  if (!row) {
    throw projectNotFound();
  }
  return row;
}

/** 프로젝트 만들기(A05) · 목록(B01) · 설정 일반(F08) · 기획 문서 자리(명세 C-1) */
@Injectable()
export class ProjectService {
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

  async list(userId: string, ws: string): Promise<Project[]> {
    const actor = await this.access.actorFor(ws, userId);
    const rows = await this.db.tenant(actor.workspaceId).project.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toProject);
  }

  /** 프로젝트와 기획 문서 다섯 개 · 공통 고정 문서 4종을 한 트랜잭션으로 만든다 */
  async create(
    userId: string,
    ws: string,
    input: CreateProjectInput,
  ): Promise<Project> {
    const actor = await this.access.authorize(ws, userId, 'project.create');
    const row = await onUniqueViolation(
      () =>
        this.tenant(actor).$transaction(async (tx) => {
          const project = await tx.project.create({
            data: {
              workspaceId: actor.workspaceId,
              key: input.key,
              name: input.name,
            },
          });
          await tx.document.createMany({
            data: PLANNING_ORDER.map((type) => ({
              workspaceId: actor.workspaceId,
              projectId: project.id,
              type,
              createdBy: userId,
              ownerId: userId,
            })),
          });
          await ensureFixedDevDocs(tx, {
            workspaceId: actor.workspaceId,
            projectId: project.id,
          });
          return project;
        }),
      keyTaken,
    );
    this.publish(actor, row.id, SseOp.enum.created);
    return toProject(row);
  }

  async get(userId: string, ws: string, key: string): Promise<Project> {
    const actor = await this.access.actorFor(ws, userId);
    return toProject(await this.find(actor, key));
  }

  async update(
    userId: string,
    ws: string,
    key: string,
    input: UpdateProjectInput,
  ): Promise<Project> {
    const actor = await this.access.authorize(ws, userId, 'project.manage');
    const row = await this.tenant(actor).$transaction(async (tx) => {
      const current = await findLive(tx, key);
      const settings = readProjectSettings(current.settings);
      const nextPolicy =
        input.agentPlanningWritePolicy ??
        (input.agentDirectEdit !== undefined
          ? input.agentDirectEdit
            ? PlanningWritePolicy.enum.direct_all
            : PlanningWritePolicy.enum.propose_edits
          : settings.agentPlanningWritePolicy);
      const [updated] = await tx.project.updateManyAndReturn({
        where: { id: current.id, deletedAt: null },
        data: {
          name: input.name,
          settings: {
            agentPlanningWritePolicy: nextPolicy,
            agentDirectEdit:
              nextPolicy === PlanningWritePolicy.enum.direct_all ||
              nextPolicy === PlanningWritePolicy.enum.propose_creates,
            issueAutoTransition:
              input.issueAutoTransition ?? settings.issueAutoTransition,
          },
        },
      });
      if (!updated) {
        throw projectNotFound();
      }
      return updated;
    });
    this.publish(actor, row.id, SseOp.enum.updated);
    return toProject(row);
  }

  /** 소프트 삭제(ERD E-4). 같은 키는 다시 쓸 수 있다. 동시에 지우면 한 요청만 지우고 나머지는 404 */
  async remove(userId: string, ws: string, key: string): Promise<void> {
    const actor = await this.access.authorize(ws, userId, 'project.manage');
    const projectId = await this.tenant(actor).$transaction(async (tx) => {
      const current = await findLive(tx, key);
      const { count } = await tx.project.updateMany({
        where: { id: current.id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (count === 0) {
        throw projectNotFound();
      }
      return current.id;
    });
    this.publish(actor, projectId, SseOp.enum.deleted);
  }

  async planningDocuments(
    userId: string,
    ws: string,
    key: string,
  ): Promise<PlanningDocument[]> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.find(actor, key);
    const rows = await this.tenant(actor).document.findMany({
      where: {
        projectId: project.id,
        deletedAt: null,
        type: { in: [...PLANNING_ORDER] },
      },
      select: {
        id: true,
        type: true,
        owner: { select: { user: { select: { id: true, name: true } } } },
      },
    });
    return rows
      .map(({ id, type, owner }) => ({
        id,
        kind: PlanningKind.parse(type),
        owner: owner?.user ?? null,
      }))
      .sort(
        (a, b) =>
          PLANNING_ORDER.indexOf(a.kind) - PLANNING_ORDER.indexOf(b.kind),
      );
  }

  private publish(actor: Actor, projectId: string, op: SseOp): void {
    this.events.publish(actor.workspaceId, {
      entity: SseEntity.enum.project,
      op,
      id: projectId,
      projectId,
    });
  }

  private tenant(actor: Actor): TenantClient {
    return this.db.tenant(actor.workspaceId);
  }

  /** 지워지지 않은 프로젝트. 없으면 404 */
  find(actor: Actor, key: string): Promise<ProjectRow> {
    return findLive(this.tenant(actor), key);
  }
}
