import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  QA_TC_LOCK_TTL_MS,
  type QaTcWorkbookParam,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  Database,
  type Prisma,
  type TenantClient,
} from '@/infra/prisma/index.ts';
import { qaCaseChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

export const WORKBOOK_NOT_FOUND = 'TC 통합 문서를 찾을 수 없습니다.';
const QA_CASE_NOT_FOUND = 'QA 건을 찾을 수 없습니다.';
const LOCK_CONFLICT =
  '다른 편집이 잠금을 가지고 있거나 잠금이 유효하지 않습니다.';

export type QaTcScope = { actor: WorkspaceActor; projectId: string };
export type QaTcTx = Parameters<Parameters<TenantClient['$transaction']>[0]>[0];

export function lockConflict(): AppError {
  return new AppError(
    ErrorCode.QaTcLockConflict,
    HttpStatus.CONFLICT,
    LOCK_CONFLICT,
  );
}

export function expiryFrom(now: Date): Date {
  return new Date(now.getTime() + QA_TC_LOCK_TTL_MS);
}

export function jsonValue(content: unknown): Prisma.InputJsonValue {
  return content as Prisma.InputJsonValue;
}

export function lockKey(workspaceId: string, qaCaseId: string) {
  return { workspaceId_qaCaseId: { workspaceId, qaCaseId } };
}

/** QA TC 통합 문서의 접근 범위 확인과 변경 알림 */
@Injectable()
export class QaTcAccess {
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

  async scope(
    userId: string,
    params: QaTcWorkbookParam,
    edit: boolean,
  ): Promise<QaTcScope> {
    const actor = edit
      ? await this.access.authorize(params.ws, userId, 'qa.edit')
      : await this.access.actorFor(params.ws, userId);
    const project = await this.projects.find(actor, params.projectKey);
    await this.findCase(this.tenant(actor), project.id, params);
    return { actor, projectId: project.id };
  }

  async findCase(
    client: TenantClient | QaTcTx,
    projectId: string | null,
    params: QaTcWorkbookParam,
  ): Promise<void> {
    const row = await client.qaCase.findFirst({
      where: {
        id: params.qaCaseId,
        ...(projectId
          ? { projectId }
          : { project: { key: params.projectKey, deletedAt: null } }),
      },
      select: { id: true },
    });
    if (!row) {
      throw notFoundError(QA_CASE_NOT_FOUND);
    }
  }

  async requireWorkbook(tx: QaTcTx, qaCaseId: string): Promise<void> {
    const workbook = await tx.qaTcWorkbook.findFirst({
      where: { qaCaseId },
      select: { id: true },
    });
    if (!workbook) {
      throw notFoundError(WORKBOOK_NOT_FOUND);
    }
  }

  publish(
    scope: QaTcScope,
    qaCaseId: string,
    op: typeof SseOp.enum.created | typeof SseOp.enum.updated,
  ): void {
    this.events.publish(
      scope.actor.workspaceId,
      qaCaseChanged(scope.projectId, qaCaseId, op),
    );
  }

  tenant(actor: WorkspaceActor): TenantClient {
    return this.db.tenant(actor.workspaceId);
  }
}
