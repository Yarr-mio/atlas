import { Inject, Injectable } from '@nestjs/common';
import {
  type CreateQaIncidentInput,
  type ProjectParam,
  type QaIncident,
  type QaIncidentDetail,
  qaIncidentKey,
  type QaIncidentSeqParam,
  SseOp,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import { qaIncidentChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { writtenOn } from '@/modules/document/document-seed.service.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import {
  incidentContent,
  newIncidentState,
} from '@/modules/qa-case/qa-incident-content.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const INCIDENT_NOT_FOUND = '장애 리포트를 찾을 수 없습니다.';
const PROJECT_NOT_FOUND = '프로젝트를 찾을 수 없습니다.';

/** 목록에 필요한 칸, 본문 상태 제외 */
const LIST_SELECT = {
  id: true,
  seq: true,
  type: true,
  title: true,
  createdAt: true,
  updatedAt: true,
  creator: { select: { id: true, name: true } },
} as const;

interface IncidentRow {
  id: string;
  seq: number;
  type: QaIncident['type'];
  title: string;
  createdAt: Date;
  updatedAt: Date;
  creator: { id: string; name: string };
}

function toIncident(row: IncidentRow): QaIncident {
  return {
    id: row.id,
    seq: row.seq,
    key: qaIncidentKey(row.seq),
    type: row.type,
    title: row.title,
    createdBy: { userId: row.creator.id, name: row.creator.name },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** 장애 리포트 목록, 조회, 템플릿으로 만들기 */
@Injectable()
export class QaIncidentService {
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

  async list(userId: string, params: ProjectParam): Promise<QaIncident[]> {
    const actor = await this.access.actorFor(params.ws, userId);
    const project = await this.projects.find(actor, params.projectKey);
    const rows = await this.db
      .tenant(actor.workspaceId)
      .qaIncidentReport.findMany({
        where: { projectId: project.id },
        select: LIST_SELECT,
        orderBy: { seq: 'desc' },
      });
    return rows.map(toIncident);
  }

  async getBySeq(
    userId: string,
    params: QaIncidentSeqParam,
  ): Promise<QaIncidentDetail> {
    const actor = await this.access.actorFor(params.ws, userId);
    const project = await this.projects.find(actor, params.projectKey);
    const row = await this.db
      .tenant(actor.workspaceId)
      .qaIncidentReport.findFirst({
        where: { projectId: project.id, seq: params.seq },
        select: { ...LIST_SELECT, state: true },
      });
    if (!row) {
      throw notFoundError(INCIDENT_NOT_FOUND);
    }
    return {
      ...toIncident(row),
      content: incidentContent(row.state, row.type),
    };
  }

  async create(
    userId: string,
    params: ProjectParam,
    input: CreateQaIncidentInput,
  ): Promise<QaIncident> {
    const actor = await this.access.authorize(params.ws, userId, 'qa.create');
    const project = await this.projects.find(actor, params.projectKey);
    const tenant = this.db.tenant(actor.workspaceId);
    const row = await tenant.$transaction(async (tx) => {
      const author = await tx.workspaceMember.findFirstOrThrow({
        where: { userId },
        select: { user: { select: { name: true } } },
      });
      const [numbered] = await tx.project.updateManyAndReturn({
        where: { id: project.id, deletedAt: null },
        data: { incidentSeq: { increment: 1 } },
      });
      if (!numbered) {
        throw notFoundError(PROJECT_NOT_FOUND);
      }
      const seq = numbered.incidentSeq;
      const created = await tx.qaIncidentReport.create({
        data: {
          workspaceId: actor.workspaceId,
          projectId: project.id,
          seq,
          type: input.type,
          title: input.title,
          state: newIncidentState({
            type: input.type,
            seq,
            author: author.user.name,
            writtenOn: writtenOn(new Date()),
          }),
          createdBy: userId,
        },
      });
      return tx.qaIncidentReport.findFirstOrThrow({
        where: { id: created.id },
        select: LIST_SELECT,
      });
    });
    this.events.publish(
      actor.workspaceId,
      qaIncidentChanged(project.id, row.id, SseOp.enum.created),
    );
    return toIncident(row);
  }
}
