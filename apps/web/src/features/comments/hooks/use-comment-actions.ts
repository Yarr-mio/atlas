import type { CommentPin, CommentTarget, CommentThread } from '@polaris/schema';
import { useCallback, useState } from 'react';
import {
  type CommentDocRef,
  commentApi,
} from '@/features/comments/api/comment-api';
import { errorMessage } from '@/shared/api-client';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

const FALLBACK = '댓글을 저장하지 못했습니다. 다시 시도해 주세요.';

export interface CommentActions {
  busy: boolean;
  message: string | undefined;
  /** 만든 대화. 실패하면 null */
  create: (
    target: CommentTarget,
    targetLabel: string | null,
    body: string,
  ) => Promise<CommentThread | null>;
  reply: (threadId: string, body: string) => Promise<boolean>;
  edit: (threadId: string, messageId: string, body: string) => Promise<boolean>;
  remove: (threadId: string, messageId: string) => Promise<boolean>;
  resolve: (threadIds: readonly string[]) => Promise<boolean>;
  reopen: (threadId: string) => Promise<boolean>;
  movePin: (
    threadId: string,
    pin: CommentPin,
    targetLabel: string | null,
  ) => Promise<boolean>;
}

/** 댓글 쓰기(CM-3 · 4). 성공하면 문서 댓글을 다시 읽고 true, 실패하면 문구를 남기고 false */
export function useCommentActions(ref: CommentDocRef): CommentActions {
  const invalidate = useInvalidate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const run = useCallback(
    async (action: () => Promise<unknown>): Promise<boolean> => {
      setBusy(true);
      setMessage(undefined);
      try {
        await action();
        return true;
      } catch (cause) {
        setMessage(errorMessage(cause, FALLBACK));
        return false;
      } finally {
        setBusy(false);
        invalidate(wsKeys.comments(ref.ws, ref.documentId));
      }
    },
    [invalidate, ref.ws, ref.documentId],
  );

  return {
    busy,
    message,
    create: async (target, targetLabel, body) => {
      let created: CommentThread | null = null;
      await run(async () => {
        created = await commentApi.create(ref, target, targetLabel, body);
      });
      return created;
    },
    reply: (threadId, body) => run(() => commentApi.reply(ref, threadId, body)),
    edit: (threadId, messageId, body) =>
      run(() => commentApi.edit(ref, threadId, messageId, body)),
    remove: (threadId, messageId) =>
      run(() => commentApi.remove(ref, threadId, messageId)),
    resolve: (threadIds) =>
      run(() =>
        Promise.all(threadIds.map((id) => commentApi.resolve(ref, id))),
      ),
    reopen: (threadId) => run(() => commentApi.reopen(ref, threadId)),
    movePin: (threadId, pin, targetLabel) =>
      run(() => commentApi.movePin(ref, threadId, pin, targetLabel)),
  };
}
