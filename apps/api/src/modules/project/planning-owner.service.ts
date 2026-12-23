import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type ChangePlanningOwnerInput,
  ErrorCode,
  type PlanningDocumentParam,
  PlanningKind,
  SseEntity,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const NOT_MEMBER = '팀원만 기획 담당으로 지정할 수 있습니다.';
const DOCUMENT_NOT_FOUND = '문서를 찾을 수 없습니다.';

/** 기획 담당 바꾸기(CD-2): 팀원 누구나. 이미 보낸 알림은 옮기지 않는다 */
@Injectable()
export class PlanningOwnerService {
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

  /** 새 담당이 팀원이 아니면 400, 이 프로젝트의 기획 문서가 아니면 404 */
  async change(
    userId: string,
    { ws, projectKey, documentId }: PlanningDocumentParam,
    { userId: ownerId }: ChangePlanningOwnerInput,
  ): Promise<void> {
    const actor = await this.access.authorize(ws, userId, 'document.edit');
    const project = await this.projects.find(actor, projectKey);
    const tenant = this.db.tenant(actor.workspaceId);
    const member = await tenant.workspaceMember.findFirst({
      where: { userId: ownerId },
      select: { userId: true },
    });
    if (!member) {
      throw new AppError(
        ErrorCode.PlanningOwnerNotMember,
        HttpStatus.BAD_REQUEST,
        NOT_MEMBER,
      );
    }
    const { count } = await tenant.document.updateMany({
      where: {
        id: documentId,
        projectId: project.id,
        deletedAt: null,
        type: { in: [...PlanningKind.options] },
      },
      data: { ownerId },
    });
    if (count === 0) {
      throw notFoundError(DOCUMENT_NOT_FOUND);
    }
    this.events.publish(actor.workspaceId, {
      entity: SseEntity.enum.project,
      op: SseOp.enum.updated,
      id: project.id,
      projectId: project.id,
    });
  }
}
