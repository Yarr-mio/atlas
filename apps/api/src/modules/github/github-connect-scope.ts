import { Inject, Injectable } from '@nestjs/common';
import { repositoryFullName, type RepositoryParam } from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const REPOSITORY_NOT_FOUND = '레포를 찾을 수 없습니다.';

/** 이을 레포 한 행 */
export interface RepositoryRef {
  workspaceId: string;
  repositoryId: string;
}

export interface ConnectTarget extends RepositoryRef {
  /** `owner/name` */
  fullName: string;
  /** F09 화면 경로 */
  settingsPath: string;
}

/** 이을 레포를 찾고, 이 사람이 그 프로젝트를 관리할 수 있는지 본다 */
@Injectable()
export class GitHubConnectScope {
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

  /** 화면 주소의 레포 */
  async fromParams(
    userId: string,
    { ws, projectKey, repositoryId }: RepositoryParam,
  ): Promise<RepositoryRef> {
    const actor = await this.access.authorize(ws, userId, 'project.manage');
    const { workspaceId } = actor;
    const project = await this.projects.find(actor, projectKey);
    const row = await this.db.tenant(workspaceId).projectRepository.findFirst({
      where: { id: repositoryId, projectId: project.id, deletedAt: null },
      select: { id: true },
    });
    if (!row) {
      throw notFoundError(REPOSITORY_NOT_FOUND);
    }
    return { workspaceId, repositoryId: row.id };
  }

  /** GitHub에 다녀오는 사이 레포가 해제되거나 권한이 바뀌었을 수 있어 다시 본다 */
  async recheck(
    userId: string,
    { workspaceId, repositoryId }: RepositoryRef,
  ): Promise<ConnectTarget> {
    const row = await this.db.tenant(workspaceId).projectRepository.findFirst({
      where: {
        id: repositoryId,
        deletedAt: null,
        project: { deletedAt: null },
      },
      select: {
        owner: true,
        name: true,
        project: { select: { key: true } },
        workspace: { select: { slug: true } },
      },
    });
    if (!row) {
      throw notFoundError(REPOSITORY_NOT_FOUND);
    }
    const { slug } = row.workspace;
    await this.access.authorize(slug, userId, 'project.manage');
    return {
      workspaceId,
      repositoryId,
      fullName: repositoryFullName(row.owner, row.name),
      settingsPath: `/w/${slug}/p/${row.project.key}/settings`,
    };
  }
}
