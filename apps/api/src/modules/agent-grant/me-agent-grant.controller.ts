import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  UseGuards,
} from '@nestjs/common';
import type { MyAgentGrantList } from '@polaris/schema';
import { AgentGrantService } from '@/modules/agent-grant/agent-grant.service.ts';
import { AgentGrantIdParamDto } from '@/modules/agent-grant/dto.ts';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';

/** 개인 설정 > 연결된 앱(F01) · 고급 PAT(F02): 여러 팀의 내 에이전트 자격 조회 · 폐기 */
@Controller('me/agent-grants')
@UseGuards(SessionGuard)
export class MeAgentGrantController {
  private readonly grants: AgentGrantService;

  constructor(@Inject(AgentGrantService) grants: AgentGrantService) {
    this.grants = grants;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
  ): Promise<MyAgentGrantList> {
    return { items: await this.grants.listAllMine(session.userId) };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(
    @CurrentSession() session: ActiveSession,
    @Param() params: AgentGrantIdParamDto,
  ): Promise<void> {
    return this.grants.revokeByIdForUser(session.userId, params.id);
  }
}
