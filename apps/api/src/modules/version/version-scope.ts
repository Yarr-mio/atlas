import { Inject, Injectable } from '@nestjs/common';
import type { Action } from '@polaris/policy';
import type { DocumentVersionParam } from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const DOCUMENT_NOT_FOUND = '문서를 찾을 수 없습니다.';

const DOCUMENT_SELECT = {
  id: true,
  type: true,
  /** 기획 담당(CD-1 · CD-2). 담당이 팀에서 빠졌으면 null */
  ownerId: true,
  currentVersionId: true,
  draftChangeSummary: true,
  draftChangeReason: true,
  currentVersion: {
    select: {
      label: true,
      contentHash: true,
      approvals: { where: { revokedAt: null }, select: { id: true } },
    },
  },
  content: { select: { contentHash: true } },
  versions: { select: { label: true } },
} as const;

/** 요청 경로의 팀 · 프로젝트 · 문서를 확정한다. 팀원이 아니거나 다른 프로젝트 · 지운 문서면 같은 404 */
@Injectable()
export class VersionScope {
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

  async resolve(
    userId: string,
    { ws, projectKey, documentId }: DocumentVersionParam,
    action?: Action,
  ) {
    const actor = action
      ? await this.access.authorize(ws, userId, action)
      : await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const tenant = this.db.tenant(actor.workspaceId);
    const document = await tenant.document.findFirst({
      where: { id: documentId, projectId: project.id, deletedAt: null },
      select: DOCUMENT_SELECT,
    });
    if (!document) {
      throw notFoundError(DOCUMENT_NOT_FOUND);
    }
    return { actor, project, tenant, document };
  }
}
