import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { type Action, type Actor, can } from '@polaris/policy';
import { ErrorCode } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';

const FORBIDDEN_DETAIL = '이 팀에서 할 수 없는 작업입니다.';

function forbidden(): AppError {
  return new AppError(
    ErrorCode.AuthForbidden,
    HttpStatus.FORBIDDEN,
    FORBIDDEN_DETAIL,
  );
}

/** 요청 URL의 팀(slug)에서 사용자의 멤버십을 확정하고 can()으로 판정한다 (테넌시 B-3 · B-8) */
@Injectable()
export class WorkspaceAccess {
  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
  }

  /** 팀 구성원이면 Actor. 없는 팀은 404, 구성원이 아니면 403 */
  async member(userId: string, slug: string): Promise<Actor> {
    const workspace = await this.db.global.workspace.findUnique({
      where: { slug },
    });
    if (!workspace) {
      throw new AppError(
        ErrorCode.RequestNotFound,
        HttpStatus.NOT_FOUND,
        '팀을 찾을 수 없습니다.',
      );
    }
    const membership = await this.db
      .tenant(workspace.id)
      .workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: workspace.id, userId } },
      });
    if (!membership) {
      throw forbidden();
    }
    return { workspaceId: workspace.id, role: membership.role };
  }

  /** 구성원이고 팀 역할이 action을 허용해야 통과한다 */
  async authorize(
    userId: string,
    slug: string,
    action: Action,
  ): Promise<Actor> {
    const actor = await this.member(userId, slug);
    if (!can(actor, action, { workspaceId: actor.workspaceId })) {
      throw forbidden();
    }
    return actor;
  }
}
