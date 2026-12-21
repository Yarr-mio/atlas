import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type CommentThreadParam,
  ErrorCode,
  type MoveCommentPinInput,
  SseOp,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import { CommentEvents } from '@/modules/comment/comment-events.ts';
import { CommentScope } from '@/modules/comment/comment-scope.ts';
import { findLiveThread } from '@/modules/comment/comment-thread-lookup.ts';
import { pinData } from '@/modules/comment/comment-view.ts';

const NOT_A_PIN = '캔버스 핀 댓글만 옮길 수 있습니다.';

/** 캔버스 핀 옮기기(CM+1): 팀원 누구나, 다른 요소로도 옮긴다 */
@Injectable()
export class CommentPinService {
  private readonly scope: CommentScope;
  private readonly events: CommentEvents;

  constructor(
    @Inject(CommentScope) scope: CommentScope,
    @Inject(CommentEvents) events: CommentEvents,
  ) {
    this.scope = scope;
    this.events = events;
  }

  async move(
    userId: string,
    { threadId, ...params }: CommentThreadParam,
    { pin, targetLabel }: MoveCommentPinInput,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params);
    await findLiveThread(context, threadId);
    const { count } = await context.tenant.commentThread.updateMany({
      where: { id: threadId, itemKey: { not: null } },
      data: { ...pinData(pin), targetLabel: targetLabel ?? null },
    });
    if (count === 0) {
      throw new AppError(
        ErrorCode.CommentNotPin,
        HttpStatus.CONFLICT,
        NOT_A_PIN,
      );
    }
    this.events.publish(context, threadId, SseOp.enum.updated);
  }
}
