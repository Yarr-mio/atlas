import { Inject, Injectable, Logger } from '@nestjs/common';
import { repositoryFullName } from '@polaris/schema';
import {
  Database,
  RepositorySource,
  type TenantClient,
} from '@/infra/prisma/index.ts';
import {
  GITHUB_APP_CLIENT,
  type GitHubAppClient,
} from '@/modules/github/github-app.client.ts';
import { GitHubRequestError } from '@/modules/github/github-http.ts';
import { toSnapshot } from '@/modules/github/github-pull-request.ts';
import { pullRequestUrl } from '@/modules/github/pull-request-links.ts';
import { savePullRequests } from '@/modules/github/pull-request-store.ts';

interface UnreadRepository {
  id: string;
  owner: string;
  name: string;
  installationId: bigint | null;
  githubRepositoryId: bigint | null;
}

/**
 * 이은 레포에 이미 열려 있던 PR을 한 번 읽어 채운다. 웹훅은 이은 뒤의 일만 알려 주므로, 이것을 마치기 전에는
 * 브랜치 이름으로만 이어진 PR이 더 있는지 알 수 없다. 읽지 못한 레포는 표시가 빈 채로 남아 다음에 다시 읽는다
 */
@Injectable()
export class OpenPullRequestReader {
  private readonly logger = new Logger(OpenPullRequestReader.name);
  private readonly db: Database;
  private readonly client: GitHubAppClient | null;

  constructor(
    @Inject(Database) db: Database,
    @Inject(GITHUB_APP_CLIENT) client: GitHubAppClient | null,
  ) {
    this.db = db;
    this.client = client;
  }

  /** 이 팀에서 아직 읽지 않은 레포를 모두 읽는다. GitHub가 답하지 않아도 실패하지 않는다 */
  async fill(workspaceId: string): Promise<void> {
    const { client } = this;
    if (!client) {
      return;
    }
    const tenant = this.db.tenant(workspaceId);
    const unread = await tenant.projectRepository.findMany({
      where: {
        source: RepositorySource.github_app,
        openPullsReadAt: null,
        deletedAt: null,
        project: { deletedAt: null },
      },
      select: {
        id: true,
        owner: true,
        name: true,
        installationId: true,
        githubRepositoryId: true,
      },
    });
    await Promise.all(
      unread.map(async (repository) => {
        try {
          await this.read(client, tenant, workspaceId, repository);
        } catch (error) {
          this.logger.warn(
            `열린 PR을 읽지 못했습니다: ${error instanceof GitHubRequestError ? error.message : '저장 실패'}`,
          );
        }
      }),
    );
  }

  private async read(
    client: GitHubAppClient,
    tenant: TenantClient,
    workspaceId: string,
    { id, owner, name, installationId, githubRepositoryId }: UnreadRepository,
  ): Promise<void> {
    if (installationId === null || githubRepositoryId === null) {
      return;
    }
    const repository = repositoryFullName(owner, name);
    const token = await client.installationToken(installationId, {
      repositoryIds: [githubRepositoryId],
      permission: 'pull_requests',
    });
    const open = await client.openPullRequests(token, repository);
    if (open.some(({ base }) => base.repo.id !== githubRepositoryId)) {
      return;
    }
    await savePullRequests(
      tenant,
      open.map(toSnapshot).map((snapshot) => ({
        workspaceId,
        repository,
        url: pullRequestUrl(repository, snapshot.number),
        snapshot,
      })),
    );
    await tenant.projectRepository.updateMany({
      where: { id, installationId, githubRepositoryId },
      data: { openPullsReadAt: new Date() },
    });
  }
}
