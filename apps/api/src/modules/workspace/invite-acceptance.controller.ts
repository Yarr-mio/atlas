import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  type AcceptedInvite,
  ErrorCode,
  type InvitePreview,
} from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { AppError } from '@/common/errors/app-error.ts';
import type { CookieResponse, HttpRequest } from '@/common/http/http-types.ts';
import {
  AuthCookie,
  clearAuthCookie,
  cookieOptions,
  INVITE_COOKIE_MS,
  readAuthCookie,
  useSecureCookies,
} from '@/modules/auth/auth-cookies.ts';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { HoldInviteDto } from '@/modules/workspace/dto.ts';
import { InviteAcceptanceService } from '@/modules/workspace/invite-acceptance.service.ts';

/**
 * 초대 열기 · 수락 (A03 · K03, AC-7).
 * 토큰은 URL에서 한 번 받아 HttpOnly 쿠키에 보관하고, 로그인 · 가입을 거쳐 수락할 때까지 쓴다.
 */
@Controller('invites')
export class InviteAcceptanceController {
  private readonly acceptance: InviteAcceptanceService;
  private readonly secure: boolean;

  constructor(
    @Inject(InviteAcceptanceService) acceptance: InviteAcceptanceService,
    @Inject(ENV) env: Pick<Env, 'NODE_ENV'>,
  ) {
    this.acceptance = acceptance;
    this.secure = useSecureCookies(env.NODE_ENV);
  }

  @Post('hold')
  async hold(
    @Body() body: HoldInviteDto,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<InvitePreview> {
    const preview = await this.acceptance.preview(body.token);
    response.cookie(
      AuthCookie.Invite,
      body.token,
      cookieOptions(this.secure, INVITE_COOKIE_MS),
    );
    return preview;
  }

  @Get('current')
  current(@Req() request: HttpRequest): Promise<InvitePreview> {
    return this.acceptance.preview(this.heldToken(request));
  }

  @Post('current/accept')
  @UseGuards(SessionGuard)
  async accept(
    @CurrentSession() session: ActiveSession,
    @Req() request: HttpRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<AcceptedInvite> {
    const accepted = await this.acceptance.accept(
      this.heldToken(request),
      session.userId,
    );
    clearAuthCookie(response, AuthCookie.Invite, this.secure);
    return accepted;
  }

  /** 거절: 보관한 토큰만 버린다(초대 자체는 남는다) */
  @Delete('current')
  @HttpCode(HttpStatus.NO_CONTENT)
  decline(@Res({ passthrough: true }) response: CookieResponse): void {
    clearAuthCookie(response, AuthCookie.Invite, this.secure);
  }

  private heldToken(request: HttpRequest): string {
    const token = readAuthCookie(request, AuthCookie.Invite);
    if (!token) {
      throw new AppError(
        ErrorCode.InviteInvalid,
        HttpStatus.NOT_FOUND,
        '열어 둔 초대가 없습니다.',
      );
    }
    return token;
  }
}
