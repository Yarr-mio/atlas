import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { EmailLoginResult } from '@polaris/schema';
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
  isSafeOAuthReturn,
  readAuthCookie,
  useSecureCookies,
} from '@/modules/auth/auth-cookies.ts';
import { SendEmailCodeDto, VerifyEmailCodeDto } from '@/modules/auth/dto.ts';
import { EmailLoginService } from '@/modules/auth/email-login.service.ts';
import { LoginResultKind } from '@/modules/auth/login.service.ts';
import { writeLoginResultCookies } from '@/modules/auth/login-result-cookies.ts';
import { FlowMode } from '@/modules/auth/oauth-flow.ts';
import { redirectPathOf } from '@/modules/auth/web-redirects.ts';

/** 이메일 인증번호 로그인 (AC-9, A02) */
@Controller('auth/email')
export class EmailLoginController {
  private readonly emailLogin: EmailLoginService;
  private readonly env: Pick<Env, 'NODE_ENV'>;

  constructor(
    @Inject(EmailLoginService) emailLogin: EmailLoginService,
    @Inject(ENV) env: Pick<Env, 'NODE_ENV'>,
  ) {
    this.emailLogin = emailLogin;
    this.env = env;
  }

  @Post('code')
  @HttpCode(HttpStatus.NO_CONTENT)
  async sendCode(
    @Body() body: SendEmailCodeDto,
    @Req() request: HttpRequest,
  ): Promise<void> {
    await this.emailLogin.sendCode(body.email, request.ip ?? null);
  }

  /** 맞으면 세션(또는 막힌 로그인 안내) 쿠키를 싣고 웹이 이동할 경로를 준다 */
  @Post('verify')
  @HttpCode(HttpStatus.OK)
  async verify(
    @Body() body: VerifyEmailCodeDto,
    @Req() request: HttpRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<EmailLoginResult> {
    const result = await this.emailLogin.verify({
      email: body.email,
      code: body.code,
      inviteToken: readAuthCookie(request, AuthCookie.Invite),
      userAgent: headerOf(request, 'user-agent'),
    });
    const secure = useSecureCookies(this.env.NODE_ENV);
    writeLoginResultCookies(response, result, secure);
    const oauthReturn = readAuthCookie(request, AuthCookie.OAuthReturn);
    if (
      result.kind === LoginResultKind.SignedIn &&
      !result.next &&
      isSafeOAuthReturn(oauthReturn)
    ) {
      clearAuthCookie(response, AuthCookie.OAuthReturn, secure);
      return { redirectTo: oauthReturn };
    }
    return { redirectTo: redirectPathOf(FlowMode.enum.login, result) };
  }
}
