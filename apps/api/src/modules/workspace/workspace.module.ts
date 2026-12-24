import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { AgentGuideService } from '@/modules/workspace/agent-guide.service.ts';
import { AuditService } from '@/modules/workspace/audit.service.ts';
import { EmailInvitesService } from '@/modules/workspace/email-invites.service.ts';
import { InviteMailer } from '@/modules/workspace/invite-mailer.service.ts';
import { InviteAcceptanceController } from '@/modules/workspace/invite-acceptance.controller.ts';
import { InviteAcceptanceService } from '@/modules/workspace/invite-acceptance.service.ts';
import { InvitesController } from '@/modules/workspace/invites.controller.ts';
import { InvitesService } from '@/modules/workspace/invites.service.ts';
import { MembersController } from '@/modules/workspace/members.controller.ts';
import { MembersService } from '@/modules/workspace/members.service.ts';
import { TeamSettingsController } from '@/modules/workspace/team-settings.controller.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';
import { WorkspaceService } from '@/modules/workspace/workspace.service.ts';
import { WorkspacesController } from '@/modules/workspace/workspaces.controller.ts';

@Module({
  imports: [AuthModule],
  controllers: [
    WorkspacesController,
    MembersController,
    InvitesController,
    InviteAcceptanceController,
    TeamSettingsController,
  ],
  providers: [
    WorkspaceAccess,
    WorkspaceService,
    MembersService,
    InvitesService,
    EmailInvitesService,
    InviteMailer,
    InviteAcceptanceService,
    AgentGuideService,
    AuditService,
  ],
  exports: [WorkspaceAccess, AuditService, AgentGuideService],
})
export class WorkspaceModule {}
