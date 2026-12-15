import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { type Action, type Actor, can } from '@polaris/policy';
import { ErrorCode } from '@polaris/schema';
// 리뷰(2026-12-17): 지역 notFound · 그대로 쓰던 404 AppError를 common/errors의 notFoundError로 바꿨다
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';

/** 요청 URL의 팀에서 요청한 사람의 멤버십 */
export interface WorkspaceActor extends Actor {
  userId: string;
  slug: string;
  name: string;
}

/** URL의 팀 주소 + 세션 사용자 → actor 확정, can() 판정 (테넌시 B-3 · B-4) */
@Injectable()
export class WorkspaceAccess {
  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
  }

  /** 팀이 없거나 구성원이 아니면 같은 404 (다른 팀의 존재를 드러내지 않는다) */
  async actorFor(slug: string, userId: string): Promise<WorkspaceActor> {
    const actor = await this.findActor(slug, userId);
    if (!actor) {
      throw notFoundError('팀을 찾을 수 없습니다.');
    }
    return actor;
  }

  /** 팀이 없거나 구성원이 아니면 null */
  async findActor(
    slug: string,
    userId: string,
  ): Promise<WorkspaceActor | null> {
    const workspace = await this.db.global.workspace.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        name: true,
        members: { where: { userId }, select: { role: true } },
      },
    });
    const membership = workspace?.members[0];
    if (!workspace || !membership) {
      return null;
    }
    return {
      workspaceId: workspace.id,
      role: membership.role,
      userId,
      slug: workspace.slug,
      name: workspace.name,
    };
  }

  async authorize(
    slug: string,
    userId: string,
    action: Action,
  ): Promise<WorkspaceActor> {
    const actor = await this.actorFor(slug, userId);
    this.assertCan(actor, action);
    return actor;
  }

  /** 액션이 대상에 따라 정해져 actor를 먼저 읽어야 할 때 (휴지통 대상 종류 등) */
  assertCan(actor: WorkspaceActor, action: Action): void {
    if (!can(actor, action, { workspaceId: actor.workspaceId })) {
      throw new AppError(
        ErrorCode.AuthForbidden,
        HttpStatus.FORBIDDEN,
        '이 팀에서 이 작업을 할 권한이 없습니다.',
      );
    }
  }
}
