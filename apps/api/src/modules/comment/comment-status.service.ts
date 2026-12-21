import { Inject, Injectable } from '@nestjs/common';
import {
  type CommentThreadParam,
  CommentThreadStatus,
  SseOp,
} from '@polaris/schema';
import { CommentEvents } from '@/modules/comment/comment-events.ts';
import { CommentScope } from '@/modules/comment/comment-scope.ts';
import { findLiveThread } from '@/modules/comment/comment-thread-lookup.ts';

/** 대화 해결 · 다시 열기(CM-4 · AC-PE-24). 팀원 누구나 */
@Injectable()
export class CommentStatusService {
  private readonly scope: CommentScope;
  private readonly events: CommentEvents;

  constructor(
    @Inject(CommentScope) scope: CommentScope,
    @Inject(CommentEvents) events: CommentEvents,
  ) {
    this.scope = scope;
    this.events = events;
  }

  resolve(userId: string, params: CommentThreadParam): Promise<void> {
    return this.setStatus(userId, params, CommentThreadStatus.enum.resolved);
  }

  reopen(userId: string, params: CommentThreadParam): Promise<void> {
    return this.setStatus(userId, params, CommentThreadStatus.enum.open);
  }

  /** 이미 그 상태면 아무것도 바꾸지 않는다 */
  private async setStatus(
    userId: string,
    { threadId, ...params }: CommentThreadParam,
    status: CommentThreadStatus,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params);
    await findLiveThread(context, threadId);
    const resolved = status === CommentThreadStatus.enum.resolved;
    const { count } = await context.tenant.commentThread.updateMany({
      where: { id: threadId, status: { not: status } },
      data: {
        status,
        resolvedBy: resolved ? userId : null,
        resolvedAt: resolved ? new Date() : null,
      },
    });
    if (count > 0) {
      this.events.publish(context, threadId, SseOp.enum.updated);
    }
  }
}
