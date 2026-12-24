import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Redirect,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { LoginNoticeResponse } from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import {
  type CookieResponse,
  headerOf,
  type HttpRequest,
} from '@/common/http/http-types.ts';
import {
  AuthCookie,
  clearAuthCookie,
  cookieOptions,
  isSafeOAuthReturn,
  readAuthCookie,
  SHORT_COOKIE_MS,
  useSecureCookies,
} from '@/modules/auth/auth-cookies.ts';
import { AuthFlowService } from '@/modules/auth/auth-flow.service.ts';
import {
  OAuthCallbackQueryDto,
  OAuthProviderParamDto,
} from '@/modules/auth/dto.ts';
import { LoginResultKind } from '@/modules/auth/login.service.ts';
import { writeLoginResultCookies } from '@/modules/auth/login-result-cookies.ts';
import { decodeNotice } from '@/modules/auth/login-notice-cookie.ts';
import { encodeFlow, FlowMode } from '@/modules/auth/oauth-flow.ts';
import { SessionGuard } from '@/modules/auth/session.guard.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import { redirectPathOf } from '@/modules/auth/web-redirects.ts';

interface RedirectTarget {
  url: string;
  statusCode: number;
}

/** Google · GitHub 로그인 · 연결 · 로그아웃 (AC-1 · AC-2 · AC-3 · AC-4 · AC-8) */
@Controller('auth')
export class AuthController {
  private readonly flows: AuthFlowService;
  private readonly sessions: SessionService;
  private readonly env: Pick<Env, 'APP_ORIGIN' | 'NODE_ENV'>;

  constructor(
    @Inject(AuthFlowService) flows: AuthFlowService,
    @Inject(SessionService) sessions: SessionService,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN' | 'NODE_ENV'>,
  ) {
    this.flows = flows;
    this.sessions = sessions;
    this.env = env;
  }

  @Get(':provider/login')
  @Redirect()
  login(
    @Param() params: OAuthProviderParamDto,
    @Res({ passthrough: true }) response: CookieResponse,
  ): RedirectTarget {
    return this.start(params, FlowMode.enum.login, response);
  }

  @Get(':provider/link')
  @UseGuards(SessionGuard)
  @Redirect()
  link(
    @Param() params: OAuthProviderParamDto,
    @Res({ passthrough: true }) response: CookieResponse,
  ): RedirectTarget {
    return this.start(params, FlowMode.enum.link, response);
  }

  @Get(':provider/callback')
  @Redirect()
  async callback(
    @Param() params: OAuthProviderParamDto,
    @Query() query: OAuthCallbackQueryDto,
    @Req() request: HttpRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<RedirectTarget> {
    clearAuthCookie(response, AuthCookie.OAuthFlow, this.secure);
    const { mode, result } = await this.flows.finish({
      provider: params.provider,
      query,
      flowCookie: readAuthCookie(request, AuthCookie.OAuthFlow),
      sessionToken: readAuthCookie(request, AuthCookie.Session),
      inviteToken: readAuthCookie(request, AuthCookie.Invite),
      userAgent: headerOf(request, 'user-agent'),
    });
    writeLoginResultCookies(response, result, this.secure);
    const oauthReturn = readAuthCookie(request, AuthCookie.OAuthReturn);
    if (
      result.kind === LoginResultKind.SignedIn &&
      !result.next &&
      isSafeOAuthReturn(oauthReturn)
    ) {
      clearAuthCookie(response, AuthCookie.OAuthReturn, this.secure);
      return this.toWeb(oauthReturn);
    }
    return this.toWeb(redirectPathOf(mode, result));
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: HttpRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    const token = readAuthCookie(request, AuthCookie.Session);
    if (token) {
      await this.sessions.revokeToken(token);
    }
    clearAuthCookie(response, AuthCookie.Session, this.secure);
  }

  /** 막힌 로그인 안내 (K02 · K05 · 초대 필요) */
  @Get('notice')
  notice(@Req() request: HttpRequest): LoginNoticeResponse {
    return {
      notice: decodeNotice(readAuthCookie(request, AuthCookie.LoginNotice)),
    };
  }

  @Delete('notice')
  @HttpCode(HttpStatus.NO_CONTENT)
  clearNotice(@Res({ passthrough: true }) response: CookieResponse): void {
    clearAuthCookie(response, AuthCookie.LoginNotice, this.secure);
  }

  private start(
    params: OAuthProviderParamDto,
    mode: FlowMode,
    response: CookieResponse,
  ): RedirectTarget {
    const { flow, url } = this.flows.start(params.provider, mode);
    response.cookie(
      AuthCookie.OAuthFlow,
      encodeFlow(flow),
      cookieOptions(this.secure, SHORT_COOKIE_MS),
    );
    return { url, statusCode: HttpStatus.FOUND };
  }

  private toWeb(path: string): RedirectTarget {
    return {
      url: `${this.env.APP_ORIGIN}${path}`,
      statusCode: HttpStatus.FOUND,
    };
  }

  private get secure(): boolean {
    return useSecureCookies(this.env.NODE_ENV);
  }
}
