import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type CommentBodyInput,
  type CommentMessageParam,
  ErrorCode,
  InboxKind,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { lockCommentThread } from '@/infra/prisma/index.ts';
import { CommentEvents } from '@/modules/comment/comment-events.ts';
import {
  resolveMentions,
  syncMentions,
} from '@/modules/comment/comment-mentions.ts';
import {
  type CommentContext,
  CommentScope,
} from '@/modules/comment/comment-scope.ts';
import { MESSAGE_ORDER } from '@/modules/comment/comment-view.ts';
import { withdrawInbox } from '@/modules/inbox/inbox-delivery.ts';

const MESSAGE_NOT_FOUND = '댓글을 찾을 수 없습니다.';
const NOT_AUTHOR = '내 댓글만 고치거나 지울 수 있습니다.';

/** 내 댓글 수정("수정됨") · 삭제(CM-4). 원댓글을 지우면 답글까지, 지운 댓글의 멘션 받은함 행도 지운다 */
@Injectable()
export class CommentEditService {
  private readonly scope: CommentScope;
  private readonly events: CommentEvents;

  constructor(
    @Inject(CommentScope) scope: CommentScope,
    @Inject(CommentEvents) events: CommentEvents,
  ) {
    this.scope = scope;
    this.events = events;
  }

  async edit(
    userId: string,
    params: CommentMessageParam,
    { body }: CommentBodyInput,
  ): Promise<void> {
    const { context, threadId, messageId } = await this.ownMessage(
      userId,
      params,
    );
    const recipients = await context.tenant.$transaction(async (tx) => {
      await lockCommentThread(tx, context.actor.workspaceId, threadId);
      const mentions = await resolveMentions(tx, body);
      const { count } = await tx.commentMessage.updateMany({
        where: { id: messageId, deletedAt: null },
        data: { bodyMd: mentions.body, editedAt: new Date() },
      });
      if (count === 0) {
        throw notFoundError(MESSAGE_NOT_FOUND);
      }
      return syncMentions(tx, {
        workspaceId: context.actor.workspaceId,
        messageId,
        authorId: userId,
        userIds: mentions.userIds,
      });
    });
    this.events.publish(context, threadId, SseOp.enum.updated, {
      created: recipients,
    });
  }

  async remove(userId: string, params: CommentMessageParam): Promise<void> {
    const { context, threadId, messageId } = await this.ownMessage(
      userId,
      params,
    );
    const { removedThread, recipients } = await context.tenant.$transaction(
      async (tx) => {
        await lockCommentThread(tx, context.actor.workspaceId, threadId);
        const root = await tx.commentMessage.findFirst({
          where: { threadId },
          orderBy: MESSAGE_ORDER,
          select: { id: true },
        });
        const isRoot = root?.id === messageId;
        const deleted = await tx.commentMessage.updateManyAndReturn({
          where: {
            deletedAt: null,
            ...(isRoot ? { threadId } : { id: messageId }),
          },
          data: { deletedAt: new Date() },
          select: { id: true },
        });
        const withdrawn = await withdrawInbox(
          tx,
          InboxKind.enum.mention,
          deleted.map(({ id }) => id),
        );
        return { removedThread: isRoot, recipients: withdrawn };
      },
    );
    this.events.publish(
      context,
      threadId,
      removedThread ? SseOp.enum.deleted : SseOp.enum.updated,
      { deleted: recipients },
    );
  }

  /** 그 문서 · 대화의 지우지 않은 댓글이고 내가 쓴 것. 없으면 404, 남의 댓글이면 403 */
  private async ownMessage(
    userId: string,
    { threadId, messageId, ...params }: CommentMessageParam,
  ): Promise<{ context: CommentContext; threadId: string; messageId: string }> {
    const context = await this.scope.resolve(userId, params);
    const message = await context.tenant.commentMessage.findFirst({
      where: {
        id: messageId,
        threadId,
        deletedAt: null,
        thread: { documentId: context.documentId },
      },
      select: { authorId: true },
    });
    if (!message) {
      throw notFoundError(MESSAGE_NOT_FOUND);
    }
    if (message.authorId !== userId) {
      throw new AppError(
        ErrorCode.AuthForbidden,
        HttpStatus.FORBIDDEN,
        NOT_AUTHOR,
      );
    }
    return { context, threadId, messageId };
  }
}
