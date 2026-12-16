import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type CreateWorkspaceInput,
  ErrorCode,
  SseEntity,
  SseOp,
  type UpdateWorkspaceInput,
  type WorkspaceSummary,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import {
  Database,
  onUniqueViolation,
  WorkspaceRole,
} from '@/infra/prisma/index.ts';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

function slugTaken(): AppError {
  return new AppError(
    ErrorCode.WorkspaceSlugTaken,
    HttpStatus.CONFLICT,
    '이미 쓰고 있는 팀 주소입니다.',
  );
}

/** 팀 만들기(A04) · 내 팀 목록(G01) · 팀 이름(F04 일반) */
@Injectable()
export class WorkspaceService {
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

  async listMine(userId: string): Promise<WorkspaceSummary[]> {
    const memberships = await this.db.memberships(userId);
    return memberships.map(({ role, workspace }) => ({ ...workspace, role }));
  }

  /** 만든 사람이 owner. 새 팀 id로 멤버를 같은 쓰기 안에서 만든다 */
  async create(
    userId: string,
    input: CreateWorkspaceInput,
  ): Promise<WorkspaceSummary> {
    const taken = await this.db.global.workspace.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (taken) {
      throw slugTaken();
    }
    const workspace = await onUniqueViolation(
      () =>
        this.db.createWorkspaceWithOwner(
          { slug: input.slug, name: input.name },
          userId,
        ),
      slugTaken,
    );
    this.events.publish(workspace.id, {
      entity: SseEntity.enum.workspace,
      op: SseOp.enum.created,
      id: workspace.id,
    });
    return { ...workspace, role: WorkspaceRole.owner };
  }

  async summary(userId: string, ws: string): Promise<WorkspaceSummary> {
    const actor = await this.access.actorFor(ws, userId);
    return {
      id: actor.workspaceId,
      slug: actor.slug,
      name: actor.name,
      role: actor.role,
    };
  }

  async rename(
    userId: string,
    ws: string,
    input: UpdateWorkspaceInput,
  ): Promise<WorkspaceSummary> {
    const actor = await this.access.authorize(ws, userId, 'workspace.settings');
    const workspace = await this.db.global.workspace.update({
      where: { id: actor.workspaceId },
      data: { name: input.name },
      select: { id: true, slug: true, name: true },
    });
    this.events.publish(workspace.id, {
      entity: SseEntity.enum.workspace,
      op: SseOp.enum.updated,
      id: workspace.id,
    });
    return { ...workspace, role: actor.role };
  }
}
