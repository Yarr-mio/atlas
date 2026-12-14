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
import {
  type WorkspaceActor,
  WorkspaceAccess,
} from '@/modules/workspace/workspace-access.service.ts';

/** 팀 설정 > 초대 (F05 · H04 · K04): 모두 member.invite */
@Controller('workspaces/:ws')
@UseGuards(SessionGuard)
export class InvitesController {
  private readonly invites: InvitesService;
  private readonly emailInvites: EmailInvitesService;
  private readonly access: WorkspaceAccess;

  constructor(
    @Inject(InvitesService) invites: InvitesService,
    @Inject(EmailInvitesService) emailInvites: EmailInvitesService,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
  ) {
    this.invites = invites;
    this.emailInvites = emailInvites;
    this.access = access;
  }

  @Get('invites')
  async overview(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
  ): Promise<InviteOverview> {
    return this.invites.overview(await this.inviter(params.ws, session));
  }

  @Post('invites')
  @HttpCode(HttpStatus.NO_CONTENT)
  async inviteEmails(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Body() body: CreateEmailInvitesDto,
  ): Promise<void> {
    await this.emailInvites.inviteEmails(
      await this.inviter(params.ws, session),
      body,
    );
  }

  @Post('invites/:id/resend')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resend(
    @CurrentSession() session: ActiveSession,
    @Param() params: InviteParamDto,
  ): Promise<void> {
    await this.emailInvites.resend(
      await this.inviter(params.ws, session),
      params.id,
    );
  }

  @Delete('invites/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(
    @CurrentSession() session: ActiveSession,
    @Param() params: InviteParamDto,
  ): Promise<void> {
    await this.invites.revoke(
      await this.inviter(params.ws, session),
      params.id,
    );
  }

  @Post('invite-links')
  async createLink(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Body() body: CreateInviteLinkDto,
  ): Promise<CreatedInviteLink> {
    return this.invites.createLink(
      await this.inviter(params.ws, session),
      body,
    );
  }

  private inviter(ws: string, session: ActiveSession): Promise<WorkspaceActor> {
    return this.access.authorize(ws, session.userId, 'member.invite');
  }
}
