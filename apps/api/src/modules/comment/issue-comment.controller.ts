import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { IssueCommentEntry } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CommentBodyDto,
  IssueCommentParamDto,
  IssueEntryParamDto,
} from '@/modules/comment/dto.ts';
import { IssueCommentService } from '@/modules/comment/issue-comment.service.ts';

/** 이슈 댓글(W13-02): 쓰기 · 고치기 · 지우기. 읽기는 이슈 타임라인 */
@Controller('workspaces/:ws/projects/:projectKey/issues/:number/comments')
@UseGuards(SessionGuard)
export class IssueCommentController {
  private readonly comments: IssueCommentService;

  constructor(@Inject(IssueCommentService) comments: IssueCommentService) {
    this.comments = comments;
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueCommentParamDto,
    @Body() body: CommentBodyDto,
  ): Promise<IssueCommentEntry> {
    return this.comments.create(session.userId, params, body);
  }

  @Patch(':entryId')
  edit(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueEntryParamDto,
    @Body() body: CommentBodyDto,
  ): Promise<IssueCommentEntry> {
    return this.comments.edit(session.userId, params, body);
  }

  @Delete(':entryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueEntryParamDto,
  ): Promise<void> {
    return this.comments.remove(session.userId, params);
  }
}
