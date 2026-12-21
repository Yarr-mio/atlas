import { Inject, Injectable } from '@nestjs/common';
import { SseOp } from '@polaris/schema';
import {
  commentChanged,
  inboxItemChanged,
  RealtimeBus,
} from '@/infra/realtime/index.ts';
import type { CommentContext } from '@/modules/comment/comment-scope.ts';

/** 받은함에서 바뀐 사람들 */
export interface InboxChanges {
  created?: readonly string[];
  deleted?: readonly string[];
}

/** 커밋 뒤 SSE: 문서 댓글(팀 전체) + 멘션 받은함(받는 사람 본인) */
@Injectable()
export class CommentEvents {
  private readonly bus: RealtimeBus;

  constructor(@Inject(RealtimeBus) bus: RealtimeBus) {
    this.bus = bus;
  }

  publish(
    context: CommentContext,
    threadId: string,
    op: SseOp,
    inbox: InboxChanges = {},
  ): void {
    this.bus.publish(
      context.actor.workspaceId,
      commentChanged(context.projectId, context.documentId, threadId, op),
      ...(inbox.created ?? []).map((id) =>
        inboxItemChanged(id, SseOp.enum.created),
      ),
      ...(inbox.deleted ?? []).map((id) =>
        inboxItemChanged(id, SseOp.enum.deleted),
      ),
    );
  }
}
