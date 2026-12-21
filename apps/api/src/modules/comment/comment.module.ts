import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { CommentController } from '@/modules/comment/comment.controller.ts';
import { CommentEditService } from '@/modules/comment/comment-edit.service.ts';
import { CommentEvents } from '@/modules/comment/comment-events.ts';
import { CommentMoveService } from '@/modules/comment/comment-move.service.ts';
import { CommentScope } from '@/modules/comment/comment-scope.ts';
import { CommentStatusService } from '@/modules/comment/comment-status.service.ts';
import { CommentService } from '@/modules/comment/comment.service.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** 문서 댓글 · 멘션(CM-1 ~ 6 · CM+4). 지금은 기획 문서의 블록 · 요구사항 행 */
@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [CommentController],
  providers: [
    CommentScope,
    CommentEvents,
    CommentService,
    CommentEditService,
    CommentStatusService,
    CommentMoveService,
  ],
})
export class CommentModule {}
