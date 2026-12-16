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
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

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
  private readonly events: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.db = db;
    this.events = events;
  }

  async listMine(userId: string): Promise<WorkspaceSummary[]> {
    const user = await this.db.global.user.findUnique({
      where: { id: userId },
      select: {
        memberships: {
          orderBy: { createdAt: 'asc' },
          select: {
            role: true,
            workspace: { select: { id: true, slug: true, name: true } },
          },
        },
      },
    });
    return (user?.memberships ?? []).map(({ role, workspace }) => ({
      ...workspace,
      role,
    }));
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
        this.db.global.workspace.create({
          data: {
            slug: input.slug,
            name: input.name,
            members: { create: { userId, role: WorkspaceRole.owner } },
          },
          select: { id: true, slug: true, name: true },
        }),
      slugTaken,
    );
    this.events.publish(workspace.id, {
      entity: SseEntity.enum.workspace,
      op: SseOp.enum.created,
      id: workspace.id,
    });
    return { ...workspace, role: WorkspaceRole.owner };
  }

  summary(actor: WorkspaceActor): WorkspaceSummary {
    return {
      id: actor.workspaceId,
      slug: actor.slug,
      name: actor.name,
      role: actor.role,
    };
  }

  async rename(
    actor: WorkspaceActor,
    input: UpdateWorkspaceInput,
  ): Promise<WorkspaceSummary> {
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
