import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { IssueController } from '@/modules/issue/issue.controller.ts';
import { IssueMoveService } from '@/modules/issue/issue-move.service.ts';
import { IssueProgressController } from '@/modules/issue/issue-progress.controller.ts';
import { IssueProgressService } from '@/modules/issue/issue-progress.service.ts';
import { IssueQueryService } from '@/modules/issue/issue-query.service.ts';
import { IssueScope } from '@/modules/issue/issue-scope.ts';
import { IssueService } from '@/modules/issue/issue.service.ts';
import { IssueTrashTarget } from '@/modules/issue/issue-trash-target.ts';
import { LabelController } from '@/modules/issue/label.controller.ts';
import { LabelService } from '@/modules/issue/label.service.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { TrashModule } from '@/modules/trash/trash.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** 이슈(W13): 이슈 · 라벨 API, 휴지통 대상, 진행 기록 · 점유 · 인계와 받은함 알림(W13-03) */
@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule, TrashModule],
  controllers: [IssueController, LabelController, IssueProgressController],
  providers: [
    IssueScope,
    IssueService,
    IssueQueryService,
    IssueMoveService,
    IssueProgressService,
    LabelService,
    IssueTrashTarget,
  ],
  exports: [IssueScope, IssueService, IssueProgressService],
})
export class IssueModule {}
