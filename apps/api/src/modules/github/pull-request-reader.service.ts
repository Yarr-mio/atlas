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

  /** 요청을 기다리게 하지 않고 뒤에서 채운다. 하나라도 채웠으면 화면에 알리게 onFilled를 부른다 */
  fillLater(input: PullRequestFill, onFilled: () => void): void {
    this.fill(input)
      .then((filled) => {
        if (filled > 0) {
          onFilled();
        }
      })
      .catch(() => this.logger.warn('PR 상태를 채우지 못했습니다'));
  }

  /** 채운 PR 수를 준다. 읽지 못한 PR은 빈 채로 둔다 */
  private async fill({
    workspaceId,
    projectId,
    urls,
  }: PullRequestFill): Promise<number> {
    const { client } = this;
    if (!client || urls.length === 0) {
      return 0;
    }
    let filled = 0;
    const tenant = this.db.tenant(workspaceId);
    for (const target of await this.readable(tenant, projectId, urls)) {
      try {
        await this.read(client, tenant, workspaceId, target);
        filled += 1;
      } catch (error) {
        this.logger.warn(
          `PR 상태를 읽지 못했습니다: ${error instanceof GitHubRequestError ? error.message : '저장 실패'}`,
        );
      }
    }
    return filled;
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
