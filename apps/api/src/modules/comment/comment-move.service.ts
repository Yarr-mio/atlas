import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type CommentThreadParam,
  ErrorCode,
  type MoveCommentBlockInput,
  type MoveCommentPinInput,
  SseOp,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { Prisma } from '@/infra/prisma/index.ts';
import { CommentEvents } from '@/modules/comment/comment-events.ts';
import { CommentScope } from '@/modules/comment/comment-scope.ts';
import { findLiveThread } from '@/modules/comment/comment-thread-lookup.ts';
import { decodePosition, pinData } from '@/modules/comment/comment-view.ts';

const NOT_A_PIN = '캔버스 핀 댓글만 옮길 수 있습니다.';
const NOT_A_BLOCK = '본문 블록 댓글만 위치를 고칠 수 있습니다.';
const NOT_A_TEXT = '글 범위 댓글만 끝 위치를 고칠 수 있습니다.';

/** 이 대상의 대화만 고친다: 칸이 비어 있지 않은 대화. 아니면 그 오류 */
interface MoveRule {
  where: Prisma.CommentThreadWhereInput;
  code: ErrorCode;
  message: string;
}

const PIN_RULE: MoveRule = {
  where: { itemKey: { not: null } },
  code: ErrorCode.CommentNotPin,
  message: NOT_A_PIN,
};
const BLOCK_RULE: MoveRule = {
  where: { relPosition: { not: null }, relEnd: null },
  code: ErrorCode.CommentNotBlock,
  message: NOT_A_BLOCK,
};
const TEXT_RULE: MoveRule = {
  where: { relEnd: { not: null } },
  code: ErrorCode.CommentNotBlock,
  message: NOT_A_TEXT,
};

/**
 * 대화 자리 옮기기, 팀원 누구나:
 * 캔버스 핀을 다른 요소 · 자리로(CM+1), 블록 · 글 범위 대화를 종류를 바꾸거나 되살린 새 위치로(CM-7, W10 결정 3).
 * 글 범위 대화는 끝 위치(end)도 함께 받고, 블록 대화에 끝을 주거나 글 범위 대화에 끝이 없으면 409
 * 같은 값으로 여러 번 덮어써도 결과가 같다
 */
@Injectable()
export class CommentMoveService {
  private readonly scope: CommentScope;
  private readonly events: CommentEvents;

  constructor(
    @Inject(CommentScope) scope: CommentScope,
    @Inject(CommentEvents) events: CommentEvents,
  ) {
    this.scope = scope;
    this.events = events;
  }

  movePin(
    userId: string,
    params: CommentThreadParam,
    { pin, targetLabel }: MoveCommentPinInput,
  ): Promise<void> {
    return this.move(userId, params, PIN_RULE, {
      ...pinData(pin),
      targetLabel: targetLabel ?? null,
    });
  }

  moveBlock(
    userId: string,
    params: CommentThreadParam,
    { position, end }: MoveCommentBlockInput,
  ): Promise<void> {
    const relPosition = decodePosition(position);
    return end === undefined
      ? this.move(userId, params, BLOCK_RULE, { relPosition })
      : this.move(userId, params, TEXT_RULE, {
          relPosition,
          relEnd: decodePosition(end),
        });
  }

  private async move(
    userId: string,
    { threadId, ...params }: CommentThreadParam,
    rule: MoveRule,
    data: Prisma.CommentThreadUpdateManyMutationInput,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params);
    await findLiveThread(context, threadId);
    const { count } = await context.tenant.commentThread.updateMany({
      where: { id: threadId, ...rule.where },
      data,
    });
    if (count === 0) {
      throw new AppError(rule.code, HttpStatus.CONFLICT, rule.message);
    }
    this.events.publish(context, threadId, SseOp.enum.updated);
  }
}
