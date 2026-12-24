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
import type { AgentGrantList, CreatedAgentGrant } from '@polaris/schema';
import { AgentGrantService } from '@/modules/agent-grant/agent-grant.service.ts';
import {
  AgentGrantParamDto,
  AgentGrantWsParamDto,
  CreateAgentGrantDto,
} from '@/modules/agent-grant/dto.ts';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';

/** 개인 설정 > 에이전트 연결 (F10): 내 PAT 발급 · 목록 · 폐기 */
@Controller('workspaces/:ws/agent-grants')
@UseGuards(SessionGuard)
export class AgentGrantController {
  private readonly grants: AgentGrantService;

  constructor(@Inject(AgentGrantService) grants: AgentGrantService) {
    this.grants = grants;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
    @Param() params: AgentGrantWsParamDto,
  ): Promise<AgentGrantList> {
    return { items: await this.grants.listMine(session.userId, params.ws) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: AgentGrantWsParamDto,
    @Body() body: CreateAgentGrantDto,
  ): Promise<CreatedAgentGrant> {
    return this.grants.createPat(session.userId, params.ws, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(
    @CurrentSession() session: ActiveSession,
    @Param() params: AgentGrantParamDto,
  ): Promise<void> {
    return this.grants.revokeMine(session.userId, params.ws, params.id);
  }
}
