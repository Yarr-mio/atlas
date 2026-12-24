import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  DevDocExternalLinkKind,
  parseGitHubLink,
  type ParsedGitHubLink,
  repositoryFullName,
} from '@polaris/schema';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import {
  type ConnectedRepository,
  connectedRepositories,
} from '@/modules/github/connected-repositories.ts';
import {
  GITHUB_APP_CLIENT,
  type GitHubAppClient,
} from '@/modules/github/github-app.client.ts';
import { GitHubRequestError } from '@/modules/github/github-http.ts';
import { toSnapshot } from '@/modules/github/github-pull-request.ts';
import { savePullRequest } from '@/modules/github/pull-request-store.ts';

export interface PullRequestFill {
  workspaceId: string;
  projectId: string;
  /** 정규화한 주소들. 이어지지 않은 레포의 PR과 이슈 주소는 건너뛴다 */
  urls: readonly string[];
}

interface Readable {
  link: ParsedGitHubLink;
  fullName: string;
  repository: ConnectedRepository;
}

/** 이미 있는 PR의 상태를 GitHub에서 한 번 읽어 채운다. 그 뒤로는 웹훅이 바꾼다 */
@Injectable()
export class PullRequestReader {
  private readonly logger = new Logger(PullRequestReader.name);
  private readonly db: Database;
  private readonly client: GitHubAppClient | null;

  constructor(
    @Inject(Database) db: Database,
    @Inject(GITHUB_APP_CLIENT) client: GitHubAppClient | null,
  ) {
    this.db = db;
    this.client = client;
  }

  /** 읽지 못한 PR은 빈 채로 둔다(링크를 다는 일까지 실패시키지 않는다) */
  async fill({ workspaceId, projectId, urls }: PullRequestFill): Promise<void> {
    const { client } = this;
    if (!client || urls.length === 0) {
      return;
    }
    const tenant = this.db.tenant(workspaceId);
    for (const target of await this.readable(tenant, projectId, urls)) {
      try {
        await this.read(client, tenant, workspaceId, target);
      } catch (error) {
        this.logger.warn(
          `PR 상태를 읽지 못했습니다: ${error instanceof GitHubRequestError ? error.message : '저장 실패'}`,
        );
      }
    }
  }

  private async readable(
    tenant: TenantClient,
    projectId: string,
    urls: readonly string[],
  ): Promise<Readable[]> {
    const connected = await connectedRepositories(tenant, projectId);
    return urls.flatMap((url) => {
      const link = parseGitHubLink(url);
      if (link?.kind !== DevDocExternalLinkKind.enum.github_pr) {
        return [];
      }
      const fullName = repositoryFullName(link.owner, link.name);
      const repository = connected.get(fullName);
      return repository ? [{ link, fullName, repository }] : [];
    });
  }

  private async read(
    client: GitHubAppClient,
    tenant: TenantClient,
    workspaceId: string,
    { link, fullName, repository }: Readable,
  ): Promise<void> {
    const { installationId, githubRepositoryId } = repository;
    const token = await client.installationToken(installationId, {
      repositoryIds: [githubRepositoryId],
      permission: 'pull_requests',
    });
    const data = await client.pullRequest(token, fullName, link.number);
    if (data.base.repo.id !== githubRepositoryId) {
      return;
    }
    await tenant.$transaction((tx) =>
      savePullRequest(tx, {
        workspaceId,
        repository: fullName,
        url: link.url,
        snapshot: toSnapshot(data),
      }),
    );
  }
}
