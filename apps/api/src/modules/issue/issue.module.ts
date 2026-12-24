import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { GitHubAppModule } from '@/modules/github/github-app.module.ts';
import { IssueController } from '@/modules/issue/issue.controller.ts';
import { IssueMoveService } from '@/modules/issue/issue-move.service.ts';
import { IssueProgressController } from '@/modules/issue/issue-progress.controller.ts';
import { IssueProgressService } from '@/modules/issue/issue-progress.service.ts';
import { IssueProgressTimeline } from '@/modules/issue/issue-progress-timeline.ts';
import { IssueQueryService } from '@/modules/issue/issue-query.service.ts';
import { IssueScope } from '@/modules/issue/issue-scope.ts';
import { IssueService } from '@/modules/issue/issue.service.ts';
import { IssueTeamController } from '@/modules/issue/issue-team.controller.ts';
import { IssueTeamService } from '@/modules/issue/issue-team.service.ts';
import { IssueTrashTarget } from '@/modules/issue/issue-trash-target.ts';
import { IssueLinkController } from '@/modules/issue/issue-link.controller.ts';
import { IssueLinkService } from '@/modules/issue/issue-link.service.ts';
import { IssueTimelineController } from '@/modules/issue/issue-timeline.controller.ts';
import {
  IssueTimelineService,
  IssueTimelineSources,
} from '@/modules/issue/issue-timeline.ts';
import { IssueWorkContextService } from '@/modules/issue/issue-work-context.service.ts';
import { LabelController } from '@/modules/issue/label.controller.ts';
import { LabelService } from '@/modules/issue/label.service.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { TrashModule } from '@/modules/trash/trash.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** 이슈(W13): 이슈 · 라벨 API, 휴지통 대상, 타임라인(원천은 댓글 · 진행 기록이 등록), 진행 기록 · 점유 · 인계 */
@Module({
  imports: [
    AuthModule,
    WorkspaceModule,
    ProjectModule,
    TrashModule,
    GitHubAppModule,
  ],
  controllers: [
    IssueTeamController,
    IssueController,
    IssueTimelineController,
    IssueLinkController,
    LabelController,
    IssueProgressController,
  ],
  providers: [
    IssueScope,
    IssueService,
    IssueQueryService,
    IssueMoveService,
    IssueProgressService,
    IssueProgressTimeline,
    LabelService,
    IssueTrashTarget,
    IssueTimelineSources,
    IssueTimelineService,
    IssueLinkService,
    IssueTeamService,
    IssueWorkContextService,
  ],
  exports: [
    IssueScope,
    IssueService,
    IssueQueryService,
    IssueProgressService,
    IssueTimelineSources,
    IssueTimelineService,
    IssueLinkService,
    IssueTeamService,
    IssueWorkContextService,
  ],
})
export class IssueModule {}
