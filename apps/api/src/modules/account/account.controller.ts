import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import type { DeviceSessionList, IdentityList, Me } from '@polaris/schema';
import { AccountService } from '@/modules/account/account.service.ts';
import { IdParamDto, UpdateMeDto } from '@/modules/account/dto.ts';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import {
  type ActiveSession,
  SessionService,
} from '@/modules/auth/session.service.ts';

/** 개인 설정: 프로필 · 로그인 방법(K01) · 로그인 기기(F03) */
@Controller('me')
@UseGuards(SessionGuard)
export class AccountController {
  private readonly account: AccountService;
  private readonly sessions: SessionService;

  constructor(
    @Inject(AccountService) account: AccountService,
    @Inject(SessionService) sessions: SessionService,
  ) {
    this.account = account;
    this.sessions = sessions;
  }

  @Get()
  me(@CurrentSession() session: ActiveSession): Promise<Me> {
    return this.account.me(session.userId);
  }

  @Patch()
  update(
    @CurrentSession() session: ActiveSession,
    @Body() body: UpdateMeDto,
  ): Promise<Me> {
    return this.account.update(session.userId, body);
  }

  @Get('identities')
  async identities(
    @CurrentSession() session: ActiveSession,
  ): Promise<IdentityList> {
    return { items: await this.account.identities(session.userId) };
  }

  @Delete('identities/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  unlink(
    @CurrentSession() session: ActiveSession,
    @Param() params: IdParamDto,
  ): Promise<void> {
    return this.account.unlink(session.userId, params.id);
  }

  @Get('sessions')
  async sessionList(
    @CurrentSession() session: ActiveSession,
  ): Promise<DeviceSessionList> {
    return { items: await this.sessions.list(session) };
  }

  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(
    @CurrentSession() session: ActiveSession,
    @Param() params: IdParamDto,
  ): Promise<void> {
    return this.sessions.revoke(session.userId, params.id);
  }

  @Delete('sessions')
  @HttpCode(HttpStatus.NO_CONTENT)
  revokeOthers(@CurrentSession() session: ActiveSession): Promise<void> {
    return this.sessions.revokeOthers(session);
  }
}
