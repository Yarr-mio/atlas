import { Module } from '@nestjs/common';
import { ENV } from '@/common/env/env.module.ts';
import {
  createGitHubAppConfig,
  GITHUB_APP_CONFIG,
  type GitHubAppConfig,
} from '@/modules/github/github-app.config.ts';
import {
  GITHUB_APP_CLIENT,
  GITHUB_ENDPOINTS,
  GITHUB_PUBLIC_ENDPOINTS,
  GitHubAppClient,
  type GitHubEndpoints,
} from '@/modules/github/github-app.client.ts';
import { OpenPullRequestReader } from '@/modules/github/open-pull-request-reader.service.ts';
import { PullRequestReader } from '@/modules/github/pull-request-reader.service.ts';

/** GitHub App 설정과 GitHub 호출. 프로젝트 · 이슈 · 개발 문서 모듈이 가져다 쓴다(이들에 기대지 않는다) */
@Module({
  providers: [
    { provide: GITHUB_ENDPOINTS, useValue: GITHUB_PUBLIC_ENDPOINTS },
    {
      provide: GITHUB_APP_CONFIG,
      useFactory: createGitHubAppConfig,
      inject: [ENV],
    },
    {
      provide: GITHUB_APP_CLIENT,
      useFactory: (
        config: GitHubAppConfig | null,
        endpoints: GitHubEndpoints,
      ) => config && new GitHubAppClient(config, endpoints),
      inject: [GITHUB_APP_CONFIG, GITHUB_ENDPOINTS],
    },
    PullRequestReader,
    OpenPullRequestReader,
  ],
  exports: [
    GITHUB_APP_CONFIG,
    GITHUB_APP_CLIENT,
    PullRequestReader,
    OpenPullRequestReader,
  ],
})
export class GitHubAppModule {}
