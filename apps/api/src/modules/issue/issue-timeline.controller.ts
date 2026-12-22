import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import type { IssueTimeline } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { IssueParamDto } from '@/modules/issue/dto.ts';
import { IssueTimelineService } from '@/modules/issue/issue-timeline.ts';

/** 이슈 상세 타임라인(댓글 · 진행 기록을 시간순으로) */
@Controller('workspaces/:ws/projects/:projectKey/issues/:number/timeline')
@UseGuards(SessionGuard)
export class IssueTimelineController {
  private readonly timeline: IssueTimelineService;

  constructor(@Inject(IssueTimelineService) timeline: IssueTimelineService) {
    this.timeline = timeline;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueParamDto,
  ): Promise<IssueTimeline> {
    return this.timeline.list(session.userId, params);
  }
}
