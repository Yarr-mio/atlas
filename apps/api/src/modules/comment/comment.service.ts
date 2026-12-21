import { Inject, Injectable } from '@nestjs/common';
import {
  type CommentBodyInput,
  type CommentDocumentParam,
  type CommentTarget,
  CommentTargetType,
  type CommentThread,
  type CommentThreadList,
  type CommentThreadParam,
  type CreateCommentThreadInput,
  SseOp,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { lockCommentThread, type TenantClient } from '@/infra/prisma/index.ts';
import { CommentEvents } from '@/modules/comment/comment-events.ts';
import {
  type MentionTx,
  resolveMentions,
  syncMentions,
} from '@/modules/comment/comment-mentions.ts';
import {
  type CommentContext,
  CommentScope,
} from '@/modules/comment/comment-scope.ts';
import {
  findLiveThread,
  THREAD_NOT_FOUND,
} from '@/modules/comment/comment-thread-lookup.ts';
import {
  decodePosition,
  pinData,
  LIVE_THREAD,
  THREAD_SELECT,
  toCommentThread,
} from '@/modules/comment/comment-view.ts';

const ROW_NOT_FOUND = '댓글을 달 행을 찾을 수 없습니다.';

type MessageTx = MentionTx & Pick<TenantClient, 'commentMessage' | '$queryRaw'>;

/** 문서 댓글 목록 · 대화 하나 · 새 대화 · 답글(CM-1 · CM-3 · CM-6) */
@Injectable()
export class CommentService {
  private readonly scope: CommentScope;
  private readonly events: CommentEvents;

  constructor(
    @Inject(CommentScope) scope: CommentScope,
    @Inject(CommentEvents) events: CommentEvents,
  ) {
    this.scope = scope;
    this.events = events;
  }

  /** 문서의 살아 있는 대화 전부(해결된 것 포함). 블록마다 미해결 수는 웹이 센다 */
  async list(
    userId: string,
    params: CommentDocumentParam,
  ): Promise<CommentThreadList> {
    const { tenant, documentId } = await this.scope.resolve(userId, params);
    const rows = await tenant.commentThread.findMany({
      where: { documentId, ...LIVE_THREAD },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: THREAD_SELECT,
    });
    return { items: rows.map(toCommentThread) };
  }

  /** 댓글 링크로 연 대화(CM-6). 답글이 지워졌어도 원댓글이 있으면 대화를 돌려준다 */
  async get(
    userId: string,
    { threadId, ...params }: CommentThreadParam,
  ): Promise<CommentThread> {
    return findLiveThread(await this.scope.resolve(userId, params), threadId);
  }

  async create(
    userId: string,
    params: CommentDocumentParam,
    { target, targetLabel, body }: CreateCommentThreadInput,
  ): Promise<CommentThread> {
    const context = await this.scope.resolve(userId, params);
    const where = await this.targetData(context, target);
    const { threadId, recipients } = await context.tenant.$transaction(
      async (tx) => {
        const thread = await tx.commentThread.create({
          data: {
            workspaceId: context.actor.workspaceId,
            documentId: context.documentId,
            createdBy: userId,
            targetLabel: targetLabel ?? null,
            ...where,
          },
          select: { id: true },
        });
        const created = await this.writeMessage(tx, context, thread.id, body);
        return { threadId: thread.id, recipients: created };
      },
    );
    this.events.publish(context, threadId, SseOp.enum.created, {
      created: recipients,
    });
    return findLiveThread(context, threadId);
  }

  async reply(
    userId: string,
    { threadId, ...params }: CommentThreadParam,
    { body }: CommentBodyInput,
  ): Promise<CommentThread> {
    const context = await this.scope.resolve(userId, params);
    await findLiveThread(context, threadId);
    const recipients = await context.tenant.$transaction(async (tx) => {
      await lockCommentThread(tx, context.actor.workspaceId, threadId);
      const live = await tx.commentMessage.count({
        where: { threadId, deletedAt: null },
      });
      if (live === 0) {
        throw notFoundError(THREAD_NOT_FOUND);
      }
      return this.writeMessage(tx, context, threadId, body);
    });
    this.events.publish(context, threadId, SseOp.enum.updated, {
      created: recipients,
    });
    return findLiveThread(context, threadId);
  }

  /** 블록은 상대 위치, 캔버스 핀은 요소 id와 상대 위치를 그대로, 요구사항 행은 그 행의 anchor를 단다(투영 전 새 행이면 404) */
  private async targetData(
    { tenant, documentId }: CommentContext,
    target: CommentTarget,
  ) {
    if (target.type === CommentTargetType.Block) {
      return { relPosition: decodePosition(target.position) };
    }
    if (target.type === CommentTargetType.Text) {
      return {
        relPosition: decodePosition(target.position),
        relEnd: decodePosition(target.end),
      };
    }
    if (target.type === CommentTargetType.Pin) {
      return pinData(target);
    }
    const anchor = await tenant.anchor.findFirst({
      where: { documentId, itemKey: target.itemKey, deleted: false },
      select: { id: true },
    });
    if (!anchor) {
      throw notFoundError(ROW_NOT_FOUND);
    }
    return { anchorId: anchor.id };
  }

  private async writeMessage(
    tx: MessageTx,
    context: CommentContext,
    threadId: string,
    body: string,
  ): Promise<string[]> {
    const mentions = await resolveMentions(tx, body);
    const message = await tx.commentMessage.create({
      data: {
        workspaceId: context.actor.workspaceId,
        threadId,
        authorId: context.actor.userId,
        bodyMd: mentions.body,
      },
      select: { id: true },
    });
    return syncMentions(tx, {
      workspaceId: context.actor.workspaceId,
      messageId: message.id,
      authorId: context.actor.userId,
      userIds: mentions.userIds,
    });
  }
}
