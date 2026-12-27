import { Inject, Injectable } from '@nestjs/common';
import {
  type ProjectParam,
  QaBugKind,
  QaBugStatus,
  type QaBugTask,
  QaCaseStatus,
  type QaTask,
} from '@polaris/schema';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import {
  bugTask,
  caseTasks,
  TASK_BUG_SELECT,
  TASK_CASE_SELECT,
  verifierIdOf,
} from '@/modules/qa-case/qa-task-view.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** 담당 개발자에게 남은 상태, 재현 필요도 담당은 그대로라 포함 */
const FIX_STATUSES = [
  QaBugStatus.enum.awaiting_fix,
  QaBugStatus.enum.fixing,
  QaBugStatus.enum.needs_repro,
];

/** 내가 맡은 일 다음에 팀 모두의 할당 필요 */
const BUG_ORDER: Record<QaBugTask['kind'], number> = {
  fix: 0,
  reverify: 1,
  assign: 2,
};

/** 긴급 먼저, 종류 순서대로, 같은 종류는 최근 순 */
function compareBugs(a: QaBugTask, b: QaBugTask): number {
  if (a.urgent !== b.urgent) {
    return a.urgent ? -1 : 1;
  }
  if (a.kind !== b.kind) {
    return BUG_ORDER[a.kind] - BUG_ORDER[b.kind];
  }
  return b.updatedAt.localeCompare(a.updatedAt);
}

/** 내 할 일, 저장 없이 QA 건, TC, 리포트의 지금 상태에서 계산 */
@Injectable()
export class QaTaskService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
  }

  /** 리포트, QA 건, TC 순서 */
  async listMine(userId: string, params: ProjectParam): Promise<QaTask[]> {
    const actor = await this.access.actorFor(params.ws, userId);
    const project = await this.projects.find(actor, params.projectKey);
    const tenant = this.db.tenant(actor.workspaceId);
    const [bugs, cases] = await Promise.all([
      this.bugs(tenant, project.id, userId),
      this.cases(tenant, project.id, userId),
    ]);
    return [
      ...bugs,
      ...cases.map(({ task }) => task),
      ...cases.flatMap(({ tests }) => tests),
    ];
  }

  private async bugs(tenant: TenantClient, projectId: string, userId: string) {
    const reverify = QaBugStatus.enum.awaiting_reverify;
    const rows = await tenant.qaBugReport.findMany({
      where: {
        projectId,
        /** 보기만 가능한 장애 종류는 끝낼 수 없어 제외 */
        kind: { not: QaBugKind.enum.incident },
        OR: [
          { assigneeId: userId, status: { in: FIX_STATUSES } },
          { assigneeId: null, status: QaBugStatus.enum.awaiting_fix },
          { status: reverify, createdBy: userId },
          { status: reverify, fixes: { some: { verifierId: userId } } },
        ],
      },
      select: TASK_BUG_SELECT,
    });
    return rows
      .filter((row) => row.status !== reverify || verifierIdOf(row) === userId)
      .map(bugTask)
      .sort(compareBugs);
  }

  private async cases(tenant: TenantClient, projectId: string, userId: string) {
    const rows = await tenant.qaCase.findMany({
      where: {
        projectId,
        status: { not: QaCaseStatus.enum.done },
        assignees: { some: { userId } },
      },
      select: TASK_CASE_SELECT,
      orderBy: { seq: 'desc' },
    });
    return rows.map(caseTasks);
  }
}
