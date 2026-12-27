import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Redirect,
  UseGuards,
} from '@nestjs/common';
import type { GitHubConnectStart } from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  GitHubCallbackQueryDto,
  GitHubSetupQueryDto,
} from '@/modules/github/dto.ts';
import { GitHubConnectService } from '@/modules/github/github-connect.service.ts';
import { RepositoryParamDto } from '@/modules/project/dto.ts';

interface RedirectTarget {
  url: string;
  statusCode: number;
}

/** F09 레포를 GitHub App에 잇기: 시작 · 설치 뒤 · 인가 뒤 */
@Controller()
@UseGuards(SessionGuard)
export class GitHubConnectController {
  private readonly connects: GitHubConnectService;
  private readonly env: Pick<Env, 'APP_ORIGIN'>;

  constructor(
    @Inject(GitHubConnectService) connects: GitHubConnectService,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN'>,
  ) {
    this.connects = connects;
    this.env = env;
  }

  @Post(
    'workspaces/:ws/projects/:projectKey/repositories/:repositoryId/github-app',
  )
  @HttpCode(HttpStatus.OK)
  start(
    @CurrentSession() session: ActiveSession,
    @Param() params: RepositoryParamDto,
  ): Promise<GitHubConnectStart> {
    return this.connects.start(session, params);
  }

  @Get('github/setup')
  @Redirect()
  async setup(
    @CurrentSession() session: ActiveSession,
    @Query() query: GitHubSetupQueryDto,
  ): Promise<RedirectTarget> {
    return this.redirect(await this.connects.afterInstall(session, query));
  }

  @Get('github/callback')
  @Redirect()
  async callback(
    @CurrentSession() session: ActiveSession,
    @Query() query: GitHubCallbackQueryDto,
  ): Promise<RedirectTarget> {
    return this.redirect(await this.connects.afterAuthorize(session, query));
  }

  /** 웹 화면 경로면 웹 주소를 붙이고, GitHub 주소면 그대로 */
  private redirect(target: string): RedirectTarget {
    return {
      url: new URL(target, this.env.APP_ORIGIN).toString(),
      statusCode: HttpStatus.FOUND,
    };
  }
}
