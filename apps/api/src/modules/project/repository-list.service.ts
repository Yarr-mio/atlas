import { Inject, Injectable } from '@nestjs/common';
import type { ProjectParam, ProjectRepositoryList } from '@polaris/schema';
import { Database } from '@/infra/prisma/index.ts';
import {
  GITHUB_APP_CLIENT,
  type GitHubAppClient,
} from '@/modules/github/github-app.client.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { readProjectSettings } from '@/modules/project/project-settings.ts';
import {
  liveRepositories,
  toRepository,
} from '@/modules/project/repository.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** F09 레포 목록과 이 프로젝트의 GitHub App 설정 */
@Injectable()
export class RepositoryListService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;
  private readonly githubApp: GitHubAppClient | null;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
    @Inject(GITHUB_APP_CLIENT) githubApp: GitHubAppClient | null,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
    this.githubApp = githubApp;
  }

  async list(
    userId: string,
    { ws, projectKey }: ProjectParam,
  ): Promise<ProjectRepositoryList> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const rows = await liveRepositories(
      this.db.tenant(actor.workspaceId),
      project.id,
    );
    return {
      items: rows.map(toRepository),
      githubApp: this.githubApp && {
        url: this.githubApp.installUrl(),
        issueAutoTransition: readProjectSettings(project.settings)
          .issueAutoTransition,
      },
    };
  }
}
