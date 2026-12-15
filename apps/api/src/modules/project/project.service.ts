import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Actor } from '@polaris/policy';
import {
  type CreateProjectInput,
  ErrorCode,
  PlanningKind,
  type PlanningDocument,
  type Project,
  SseEntity,
  SseOp,
  type UpdateProjectInput,
} from '@polaris/schema';
// 리뷰(2026-12-17): 지역 notFound · 그대로 쓰던 404 AppError를 common/errors의 notFoundError로 바꿨다
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  Database,
  isUniqueViolation,
  type Project as ProjectRow,
  type TenantClient,
} from '@/infra/prisma/index.ts';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { readProjectSettings } from '@/modules/project/project-settings.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const PLANNING_ORDER: readonly PlanningKind[] = PlanningKind.options;

function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    agentDirectEdit: readProjectSettings(row.settings).agentDirectEdit,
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

  /** 프로젝트와 기획 문서 다섯 개를 한 트랜잭션으로 만든다 */
  async create(
    userId: string,
    ws: string,
    input: CreateProjectInput,
  ): Promise<Project> {
    const actor = await this.access.authorize(ws, userId, 'project.create');
    try {
      const row = await this.db
        .tenant(actor.workspaceId)
        .$transaction(async (tx) => {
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
            })),
          });
          return project;
        });
      this.publish(actor, row.id, SseOp.enum.created);
      return toProject(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw keyTaken();
      }
      throw error;
    }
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
    const current = await this.find(actor, key);
    const settings = readProjectSettings(current.settings);
    const row = await this.tenant(actor).project.update({
      where: { id: current.id },
      data: {
        name: input.name,
        settings: {
          ...settings,
          agentDirectEdit: input.agentDirectEdit ?? settings.agentDirectEdit,
        },
      },
    });
    this.publish(actor, row.id, SseOp.enum.updated);
    return toProject(row);
  }

  /** 소프트 삭제(ERD E-4). 같은 키는 다시 쓸 수 있다 */
  async remove(userId: string, ws: string, key: string): Promise<void> {
    const actor = await this.access.authorize(ws, userId, 'project.manage');
    const current = await this.find(actor, key);
    await this.tenant(actor).project.update({
      where: { id: current.id },
      data: { deletedAt: new Date() },
    });
    this.publish(actor, current.id, SseOp.enum.deleted);
  }

  async planningDocuments(
    userId: string,
    ws: string,
    key: string,
  ): Promise<PlanningDocument[]> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.find(actor, key);
    const rows = await this.tenant(actor).document.findMany({
      where: { projectId: project.id, deletedAt: null },
    });
    return rows
      .map((row) => ({ id: row.id, kind: row.type }))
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
  async find(actor: Actor, key: string): Promise<ProjectRow> {
    const row = await this.tenant(actor).project.findFirst({
      where: { key, deletedAt: null },
    });
    if (!row) {
      throw notFoundError('프로젝트를 찾을 수 없습니다.');
    }
    return row;
  }
}
