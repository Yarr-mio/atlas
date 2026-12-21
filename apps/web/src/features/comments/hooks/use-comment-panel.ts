import {
  type CommentTarget,
  type CommentThread,
  CommentThreadStatus,
} from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { CommentDocRef } from '@/features/comments/api/comment-api';
import { useCommentActions } from '@/features/comments/hooks/use-comment-actions';
import { useMembers } from '@/features/workspace-settings';
import { meQuery } from '@/shared/query/me-query';

/** 미해결 대화가 없을 때 새 대화를 다는 곳과 함께 저장할 대상 이름(없으면 null) */
export interface NewThread {
  target: CommentTarget;
  label: string | null;
}

/**
 * 댓글 창 하나의 상태: 미해결 · 해결된 대화, 펼친 답글, 나 · 멘션 후보(나를 뺀 팀원), 쓰기 동작.
 * 입력은 미해결 대화가 있으면 마지막 대화의 답글, 없으면 newThread(이 블록 · 행)의 새 대화다
 */
export function useCommentPanel(
  docRef: CommentDocRef,
  threads: readonly CommentThread[],
  newThread: NewThread,
  /** 새 대화를 만들었다(창이 그 대화를 보이게 한다) */
  onCreated: (thread: CommentThread) => void,
) {
  const actions = useCommentActions(docRef);
  const members = useMembers(docRef.ws).data?.items ?? [];
  const me = useQuery(meQuery).data;
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const open = threads.filter(
    ({ status }) => status === CommentThreadStatus.enum.open,
  );
  const resolved = threads.filter(
    ({ status }) => status === CommentThreadStatus.enum.resolved,
  );
  const current = open.at(-1);

  const toggle = (id: string) =>
    setExpanded((set) => {
      const next = new Set(set);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });

  const send = async (body: string) => {
    if (!current) {
      const created = await actions.create(
        newThread.target,
        newThread.label,
        body,
      );
      if (created) {
        onCreated(created);
      }
      return created !== null;
    }
    const done = await actions.reply(current.id, body);
    if (done) {
      setExpanded((set) => new Set(set).add(current.id));
    }
    return done;
  };

  return {
    actions,
    meId: me?.id,
    candidates: members.filter(({ userId }) => userId !== me?.id),
    open,
    resolved,
    linkTarget: current ?? threads[0],
    expanded,
    toggle,
    send,
  };
}
