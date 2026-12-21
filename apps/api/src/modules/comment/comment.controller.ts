import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { CommentThread, CommentThreadList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { CommentEditService } from '@/modules/comment/comment-edit.service.ts';
import { CommentMoveService } from '@/modules/comment/comment-move.service.ts';
import { CommentStatusService } from '@/modules/comment/comment-status.service.ts';
import { CommentService } from '@/modules/comment/comment.service.ts';
import {
  CommentBodyDto,
  CommentDocumentParamDto,
  CommentMessageParamDto,
  CommentThreadParamDto,
  CreateCommentThreadDto,
  MoveCommentBlockDto,
  MoveCommentPinDto,
} from '@/modules/comment/dto.ts';

/** 문서 댓글(CM-1 ~ 6): 대화 목록 · 하나 · 새 대화 · 답글 · 수정 · 삭제 · 해결 · 다시 열기 */
@Controller(
  'workspaces/:ws/projects/:projectKey/documents/:documentId/comment-threads',
)
@UseGuards(SessionGuard)
export class CommentController {
  private readonly comments: CommentService;
  private readonly edits: CommentEditService;
  private readonly statuses: CommentStatusService;
  private readonly moves: CommentMoveService;

  constructor(
    @Inject(CommentService) comments: CommentService,
    @Inject(CommentEditService) edits: CommentEditService,
    @Inject(CommentStatusService) statuses: CommentStatusService,
    @Inject(CommentMoveService) moves: CommentMoveService,
  ) {
    this.comments = comments;
    this.edits = edits;
    this.statuses = statuses;
    this.moves = moves;
  }

  @Patch(':threadId/pin')
  @HttpCode(HttpStatus.NO_CONTENT)
  movePin(
    @CurrentSession() session: ActiveSession,
    @Param() params: CommentThreadParamDto,
    @Body() body: MoveCommentPinDto,
  ): Promise<void> {
    return this.moves.movePin(session.userId, params, body);
  }

  @Patch(':threadId/position')
  @HttpCode(HttpStatus.NO_CONTENT)
  moveBlock(
    @CurrentSession() session: ActiveSession,
    @Param() params: CommentThreadParamDto,
    @Body() body: MoveCommentBlockDto,
  ): Promise<void> {
    return this.moves.moveBlock(session.userId, params, body);
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: CommentDocumentParamDto,
  ): Promise<CommentThreadList> {
    return this.comments.list(session.userId, params);
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: CommentDocumentParamDto,
    @Body() body: CreateCommentThreadDto,
  ): Promise<CommentThread> {
    return this.comments.create(session.userId, params, body);
  }

  @Get(':threadId')
  get(
    @CurrentSession() session: ActiveSession,
    @Param() params: CommentThreadParamDto,
  ): Promise<CommentThread> {
    return this.comments.get(session.userId, params);
  }

  @Post(':threadId/messages')
  reply(
    @CurrentSession() session: ActiveSession,
    @Param() params: CommentThreadParamDto,
    @Body() body: CommentBodyDto,
  ): Promise<CommentThread> {
    return this.comments.reply(session.userId, params, body);
  }

  @Patch(':threadId/messages/:messageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  edit(
    @CurrentSession() session: ActiveSession,
    @Param() params: CommentMessageParamDto,
    @Body() body: CommentBodyDto,
  ): Promise<void> {
    return this.edits.edit(session.userId, params, body);
  }

  @Delete(':threadId/messages/:messageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentSession() session: ActiveSession,
    @Param() params: CommentMessageParamDto,
  ): Promise<void> {
    return this.edits.remove(session.userId, params);
  }

  @Post(':threadId/resolve')
  @HttpCode(HttpStatus.NO_CONTENT)
  resolve(
    @CurrentSession() session: ActiveSession,
    @Param() params: CommentThreadParamDto,
  ): Promise<void> {
    return this.statuses.resolve(session.userId, params);
  }

  @Post(':threadId/reopen')
  @HttpCode(HttpStatus.NO_CONTENT)
  reopen(
    @CurrentSession() session: ActiveSession,
    @Param() params: CommentThreadParamDto,
  ): Promise<void> {
    return this.statuses.reopen(session.userId, params);
  }
}
