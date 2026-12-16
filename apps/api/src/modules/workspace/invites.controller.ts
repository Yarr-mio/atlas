import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { CreatedInviteLink, InviteOverview } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateEmailInvitesDto,
  CreateInviteLinkDto,
  InviteParamDto,
  WorkspaceSlugParamDto,
} from '@/modules/workspace/dto.ts';
import { EmailInvitesService } from '@/modules/workspace/email-invites.service.ts';
import { InvitesService } from '@/modules/workspace/invites.service.ts';

/** 팀 설정 > 초대 (F05 · H04 · K04): 모두 member.invite */
@Controller('workspaces/:ws')
@UseGuards(SessionGuard)
export class InvitesController {
  private readonly invites: InvitesService;
  private readonly emailInvites: EmailInvitesService;

  constructor(
    @Inject(InvitesService) invites: InvitesService,
    @Inject(EmailInvitesService) emailInvites: EmailInvitesService,
  ) {
    this.invites = invites;
    this.emailInvites = emailInvites;
  }

  @Get('invites')
  overview(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
  ): Promise<InviteOverview> {
    return this.invites.overview(session.userId, params.ws);
  }

  @Post('invites')
  @HttpCode(HttpStatus.NO_CONTENT)
  async inviteEmails(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Body() body: CreateEmailInvitesDto,
  ): Promise<void> {
    await this.emailInvites.inviteEmails(session.userId, params.ws, body);
  }

  @Post('invites/:id/resend')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resend(
    @CurrentSession() session: ActiveSession,
    @Param() params: InviteParamDto,
  ): Promise<void> {
    await this.emailInvites.resend(session.userId, params.ws, params.id);
  }

  @Delete('invites/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(
    @CurrentSession() session: ActiveSession,
    @Param() params: InviteParamDto,
  ): Promise<void> {
    await this.invites.revoke(session.userId, params.ws, params.id);
  }

  @Post('invite-links')
  createLink(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Body() body: CreateInviteLinkDto,
  ): Promise<CreatedInviteLink> {
    return this.invites.createLink(session.userId, params.ws, body);
  }
}
