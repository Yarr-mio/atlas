import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { CommentController } from '@/modules/comment/comment.controller.ts';
import { CommentEditService } from '@/modules/comment/comment-edit.service.ts';
import { CommentEvents } from '@/modules/comment/comment-events.ts';
import { CommentMoveService } from '@/modules/comment/comment-move.service.ts';
import { CommentScope } from '@/modules/comment/comment-scope.ts';
import { CommentStatusService } from '@/modules/comment/comment-status.service.ts';
import { CommentService } from '@/modules/comment/comment.service.ts';
import { IssueCommentController } from '@/modules/comment/issue-comment.controller.ts';
import { IssueCommentService } from '@/modules/comment/issue-comment.service.ts';
import { IssueCommentTimeline } from '@/modules/comment/issue-comment-timeline.ts';
import { IssueModule } from '@/modules/issue/issue.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** 문서 · 이슈 댓글과 멘션(CM-1 ~ 6 · CM+4). 이슈 댓글은 이슈 타임라인의 한 원천 */
@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule, IssueModule],
  controllers: [CommentController, IssueCommentController],
  providers: [
    CommentScope,
    CommentEvents,
    CommentService,
    CommentEditService,
    CommentStatusService,
    CommentMoveService,
    IssueCommentTimeline,
    IssueCommentService,
  ],
  exports: [CommentService, IssueCommentService],
})
export class CommentModule {}
