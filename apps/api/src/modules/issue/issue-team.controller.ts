import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import type { TeamStatus } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { IssueProjectParamDto } from '@/modules/issue/dto.ts';
import { IssueTeamService } from '@/modules/issue/issue-team.service.ts';

/** E03 팀 현황(I-7). `issues/:number`보다 먼저 등록해 `team`을 번호로 읽지 않게 한다 */
@Controller('workspaces/:ws/projects/:projectKey/issues/team')
@UseGuards(SessionGuard)
export class IssueTeamController {
  private readonly team: IssueTeamService;

  constructor(@Inject(IssueTeamService) team: IssueTeamService) {
    this.team = team;
  }

  @Get()
  status(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueProjectParamDto,
  ): Promise<TeamStatus> {
    return this.team.status(session.userId, params);
  }
}
