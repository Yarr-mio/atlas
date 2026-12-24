import { HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import type { GitHubAppConfig } from '@/modules/github/github-app.config.ts';
import { createAppJwt } from '@/modules/github/github-app-jwt.ts';
import {
  fetchGitHub,
  GitHubHeaders,
  GitHubRequestError,
  requestGitHub,
} from '@/modules/github/github-http.ts';
import {
  GitHubId,
  GitHubPullRequestData,
} from '@/modules/github/github-pull-request.ts';

/** GitHub 주소. 테스트는 가짜 서버로 바꾼다 */
export interface GitHubEndpoints {
  web: string;
  api: string;
}
export const GITHUB_ENDPOINTS = Symbol('GITHUB_ENDPOINTS');
export const GITHUB_PUBLIC_ENDPOINTS: GitHubEndpoints = {
  web: 'https://github.com',
  api: 'https://api.github.com',
};

/** 설정이 없으면 null(기능 꺼짐) */
export const GITHUB_APP_CLIENT = Symbol('GITHUB_APP_CLIENT');

/** App 설정의 Callback URL(docs/github-app.md) */
const CALLBACK_PATH = '/api/github/callback';
const PAGE_SIZE = 100;
/** 한 설치의 레포를 훑는 상한(1만 개) */
const MAX_PAGES = 100;
/** 볼 수 없는 것과 없는 것을 GitHub는 403 · 404로 답한다 */
const NOT_VISIBLE_STATUSES: readonly (number | null)[] = [
  HttpStatus.FORBIDDEN,
  HttpStatus.NOT_FOUND,
];

const TokenResponse = z.object({ access_token: z.string() });
const InstallationTokenResponse = z.object({ token: z.string() });
const InstallationResponse = z.object({ id: GitHubId });
const RepositoryPage = z.object({
  repositories: z.array(z.object({ id: GitHubId, full_name: z.string() })),
});

export interface GitHubRepository {
  id: bigint;
  /** `owner/name`(소문자) */
  fullName: string;
}

export interface InstallationTokenScope {
  /** 비우면 그 설치의 모든 레포 */
  repositoryIds?: readonly bigint[];
  permission: 'pull_requests' | 'metadata';
}

/** 볼 수 없으면 null, 그 밖의 실패는 그대로 던진다 */
async function visibleOrNull<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (
      error instanceof GitHubRequestError &&
      NOT_VISIBLE_STATUSES.includes(error.status)
    ) {
      return null;
    }
    throw error;
  }
}

/** GitHub App으로 GitHub를 부른다. 읽기만 하고, 받은 토큰은 저장하지 않는다 */
export class GitHubAppClient {
  private readonly config: GitHubAppConfig;
  private readonly endpoints: GitHubEndpoints;

  constructor(config: GitHubAppConfig, endpoints: GitHubEndpoints) {
    this.config = config;
    this.endpoints = endpoints;
  }

  /** App 설치 · 설정 화면. state를 주면 설치를 마친 뒤 Setup URL로 되돌아온다 */
  installUrl(state?: string): string {
    const url = new URL(
      `/apps/${this.config.slug}/installations/new`,
      this.endpoints.web,
    );
    if (state !== undefined) {
      url.searchParams.set('state', state);
    }
    return url.toString();
  }

  /** 누가 잇는지 확인하려고 GitHub 계정으로 인가받는 화면 */
  authorizeUrl(state: string): string {
    const url = new URL('/login/oauth/authorize', this.endpoints.web);
    url.searchParams.set('client_id', this.config.clientId);
    url.searchParams.set('redirect_uri', this.callbackUrl);
    url.searchParams.set('state', state);
    return url.toString();
  }

  /** 인가 코드 → 그 사람의 토큰. 접근 확인에만 쓰고 revokeUserToken으로 버린다 */
  async exchangeCode(code: string): Promise<string> {
    const url = new URL('/login/oauth/access_token', this.endpoints.web);
    const { access_token: token } = await fetchGitHub(
      url.toString(),
      TokenResponse,
      {
        method: 'POST',
        headers: { accept: 'application/json' },
        body: {
          client_id: this.config.clientId,
          client_secret: this.config.clientSecret,
          code,
          redirect_uri: this.callbackUrl,
        },
      },
    );
    return token;
  }

  async revokeUserToken(token: string): Promise<void> {
    const { clientId, clientSecret } = this.config;
    await requestGitHub(this.api(`/applications/${clientId}/token`), {
      method: 'DELETE',
      headers: GitHubHeaders.basic(clientId, clientSecret),
      body: { access_token: token },
    });
  }

  /** 이 레포에 우리 App이 설치돼 있으면 설치 id */
  async repositoryInstallation(fullName: string): Promise<bigint | null> {
    const found = await visibleOrNull(
      fetchGitHub(
        this.api(`/repos/${fullName}/installation`),
        InstallationResponse,
        { headers: this.appHeaders() },
      ),
    );
    return found?.id ?? null;
  }

  /** 그 설치의 레포 중 이 사람이 접근할 수 있는 것. 설치를 볼 수 없으면 빈 목록 */
  async userRepositories(
    userToken: string,
    installationId: bigint,
  ): Promise<GitHubRepository[]> {
    const repositories = await visibleOrNull(
      this.repositoryPages(
        `/user/installations/${installationId}/repositories`,
        userToken,
      ),
    );
    return repositories ?? [];
  }

  /** 지금 그 설치에 든 레포 */
  async installationRepositories(
    installationId: bigint,
  ): Promise<GitHubRepository[]> {
    const token = await this.installationToken(installationId, {
      permission: 'metadata',
    });
    return this.repositoryPages('/installation/repositories', token);
  }

  /** 읽기 권한 하나로 좁힌 1시간짜리 설치 토큰 */
  async installationToken(
    installationId: bigint,
    { repositoryIds, permission }: InstallationTokenScope,
  ): Promise<string> {
    const { token } = await fetchGitHub(
      this.api(`/app/installations/${installationId}/access_tokens`),
      InstallationTokenResponse,
      {
        method: 'POST',
        headers: this.appHeaders(),
        body: {
          permissions: { [permission]: 'read' },
          ...(repositoryIds && { repository_ids: repositoryIds.map(Number) }),
        },
      },
    );
    return token;
  }

  pullRequest(
    token: string,
    fullName: string,
    number: number,
  ): Promise<GitHubPullRequestData> {
    return fetchGitHub(
      this.api(`/repos/${fullName}/pulls/${number}`),
      GitHubPullRequestData,
      { headers: GitHubHeaders.bearer(token) },
    );
  }

  private async repositoryPages(
    path: string,
    token: string,
  ): Promise<GitHubRepository[]> {
    const found: GitHubRepository[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const { repositories } = await fetchGitHub(
        this.api(`${path}?per_page=${PAGE_SIZE}&page=${page}`),
        RepositoryPage,
        { headers: GitHubHeaders.bearer(token) },
      );
      found.push(
        ...repositories.map(({ id, full_name: fullName }) => ({
          id,
          fullName: fullName.toLowerCase(),
        })),
      );
      if (repositories.length < PAGE_SIZE) {
        break;
      }
    }
    return found;
  }

  private get callbackUrl(): string {
    return `${this.config.appOrigin}${CALLBACK_PATH}`;
  }

  private api(path: string): string {
    return `${this.endpoints.api}${path}`;
  }

  private appHeaders(): Record<string, string> {
    return GitHubHeaders.bearer(
      createAppJwt(this.config.appId, this.config.privateKey),
    );
  }
}
