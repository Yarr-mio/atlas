import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { AgentGuide, AuditList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { AgentGuideService } from '@/modules/workspace/agent-guide.service.ts';
import { AuditService } from '@/modules/workspace/audit.service.ts';
import {
  AuditLogQueryDto,
  UpdateAgentGuideDto,
  WorkspaceSlugParamDto,
} from '@/modules/workspace/dto.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** 팀 설정 > 에이전트 지침(F06) · 감사 로그(F07) */
@Controller('workspaces/:ws')
@UseGuards(SessionGuard)
export class TeamSettingsController {
  private readonly guides: AgentGuideService;
  private readonly audit: AuditService;
  private readonly access: WorkspaceAccess;

  constructor(
    @Inject(AgentGuideService) guides: AgentGuideService,
    @Inject(AuditService) audit: AuditService,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
  ) {
    this.guides = guides;
    this.audit = audit;
    this.access = access;
  }

  @Get('agent-guide')
  async agentGuide(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
  ): Promise<AgentGuide> {
    const actor = await this.access.actorFor(params.ws, session.userId);
    return this.guides.get(actor);
  }

  @Put('agent-guide')
  async updateAgentGuide(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Body() body: UpdateAgentGuideDto,
  ): Promise<AgentGuide> {
    const actor = await this.access.authorize(
      params.ws,
      session.userId,
      'workspace.settings',
    );
    return this.guides.update(actor, body.content);
  }

  @Get('audit-logs')
  async auditLogs(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Query() query: AuditLogQueryDto,
  ): Promise<AuditList> {
    const actor = await this.access.authorize(
      params.ws,
      session.userId,
      'audit.read',
    );
    return this.audit.list(actor.workspaceId, query);
  }
}
