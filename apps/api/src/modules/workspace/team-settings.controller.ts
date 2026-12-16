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

/** 팀 설정 > 에이전트 지침(F06) · 감사 로그(F07) */
@Controller('workspaces/:ws')
@UseGuards(SessionGuard)
export class TeamSettingsController {
  private readonly guides: AgentGuideService;
  private readonly audit: AuditService;

  constructor(
    @Inject(AgentGuideService) guides: AgentGuideService,
    @Inject(AuditService) audit: AuditService,
  ) {
    this.guides = guides;
    this.audit = audit;
  }

  @Get('agent-guide')
  agentGuide(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
  ): Promise<AgentGuide> {
    return this.guides.get(session.userId, params.ws);
  }

  @Put('agent-guide')
  updateAgentGuide(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Body() body: UpdateAgentGuideDto,
  ): Promise<AgentGuide> {
    return this.guides.update(session.userId, params.ws, body.content);
  }

  @Get('audit-logs')
  auditLogs(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Query() query: AuditLogQueryDto,
  ): Promise<AuditList> {
    return this.audit.list(session.userId, params.ws, query);
  }
}
