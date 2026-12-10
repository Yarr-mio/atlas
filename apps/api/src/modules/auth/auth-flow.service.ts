import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type OAuthCallbackQuery,
  type OAuthProvider,
} from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { AppError } from '@/common/errors/app-error.ts';
import {
  LoginService,
  type LoginResult,
} from '@/modules/auth/login.service.ts';
import {
  OAUTH_CLIENTS,
  type OAuthClient,
  type OAuthClients,
} from '@/modules/auth/oauth/oauth-client.ts';
import {
  FlowMode,
  matchFlow,
  type OAuthFlow,
  startFlow,
} from '@/modules/auth/oauth-flow.ts';
import { SessionService } from '@/modules/auth/session.service.ts';

/** 웹 주소 아래 API가 붙는 경로 (개발 서버 · 운영 프록시) */
export const API_BASE_PATH = '/api';

export interface CallbackInput {
  provider: OAuthProvider;
  query: OAuthCallbackQuery;
  flowCookie: string | null;
  sessionToken: string | null;
  inviteToken: string | null;
  userAgent: string | null;
}

export interface CallbackOutcome {
  mode: FlowMode;
  result: LoginResult;
}

/** 제공자 로그인 왕복: 시작 URL을 만들고, 콜백을 검증해 로그인 판정으로 넘긴다 */
@Injectable()
export class AuthFlowService {
  private readonly clients: OAuthClients;
  private readonly login: LoginService;
  private readonly sessions: SessionService;
  private readonly appOrigin: string;

  constructor(
    @Inject(OAUTH_CLIENTS) clients: OAuthClients,
    @Inject(LoginService) login: LoginService,
    @Inject(SessionService) sessions: SessionService,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN'>,
  ) {
    this.clients = clients;
    this.login = login;
    this.sessions = sessions;
    this.appOrigin = env.APP_ORIGIN;
  }

  start(
    provider: OAuthProvider,
    mode: FlowMode,
  ): { flow: OAuthFlow; url: string } {
    const flow = startFlow(provider, mode);
    const url = this.client(provider).authorizationUrl(
      flow.state,
      this.callbackUrl(provider),
    );
    return { flow, url };
  }

  async finish(input: CallbackInput): Promise<CallbackOutcome> {
    const flow = matchFlow(input.flowCookie, input.provider, input.query.state);
    if (!flow) {
      throw new AppError(
        ErrorCode.AuthStateMismatch,
        HttpStatus.BAD_REQUEST,
        '로그인 요청이 만료됐거나 올바르지 않습니다. 다시 로그인해 주세요.',
      );
    }
    const linkingUserId = await this.linkingUser(flow.mode, input.sessionToken);
    const profile = await this.client(input.provider).exchange(
      input.query.code,
      this.callbackUrl(input.provider),
    );
    const result = await this.login.complete(input.provider, profile, {
      linkingUserId,
      inviteToken: input.inviteToken,
      userAgent: input.userAgent,
    });
    return { mode: flow.mode, result };
  }

  /** 연결 흐름은 로그인한 상태여야 한다 (AC-3) */
  private async linkingUser(
    mode: FlowMode,
    sessionToken: string | null,
  ): Promise<string | null> {
    if (mode !== FlowMode.enum.link) {
      return null;
    }
    const session = sessionToken
      ? await this.sessions.resolve(sessionToken)
      : null;
    if (!session) {
      throw new AppError(
        ErrorCode.AuthUnauthenticated,
        HttpStatus.UNAUTHORIZED,
        '로그인 수단을 연결하려면 먼저 로그인해야 합니다.',
      );
    }
    return session.userId;
  }

  private client(provider: OAuthProvider): OAuthClient {
    const client = this.clients[provider];
    if (!client) {
      throw new AppError(
        ErrorCode.AuthProviderUnavailable,
        HttpStatus.SERVICE_UNAVAILABLE,
        '이 로그인 방법은 아직 설정되지 않았습니다.',
      );
    }
    return client;
  }

  private callbackUrl(provider: OAuthProvider): string {
    return `${this.appOrigin}${API_BASE_PATH}/auth/${provider}/callback`;
  }
}
