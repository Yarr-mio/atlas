import {
  CommentTargetType,
  type CommentThread,
  CommentThreadStatus,
} from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { TextSelection } from '@/editors/markdown/comments';
import type { CommentDocRef } from '@/features/comments/api/comment-api';
import { useCommentActions } from '@/features/comments/hooks/use-comment-actions';
import type { TextThread } from '@/features/comments/lib/panel-threads';
import { textTargetLabel } from '@/features/comments/lib/text-target-label';
import { useMembers } from '@/features/workspace-settings';
import { meQuery } from '@/shared/query/me-query';

export interface TextCommentPanelInput {
  docRef: CommentDocRef;
  threads: readonly TextThread[];
  focusId: string | null;
  selection: TextSelection | null;
  /** 문서 이름(대상 이름 앞말) */
  title: string;
  onChoose: (threadId: string | null) => void;
}

const isOpen = ({ status }: CommentThread) =>
  status === CommentThreadStatus.enum.open;

/**
 * 개발 문서 댓글 패널 하나의 상태(W11-07 I01): 미해결 · 해결된 대화, 펼친 답글, 멘션 후보(나를 뺀 팀원).
 * 입력은 고른 미해결 대화가 있으면 그 답글, 없으면 편집기에서 고른 글의 새 대화다
 */
export function useTextCommentPanel({
  docRef,
  threads,
  focusId,
  selection,
  title,
  onChoose,
}: TextCommentPanelInput) {
  const actions = useCommentActions(docRef);
  const members = useMembers(docRef.ws).data?.items ?? [];
  const me = useQuery(meQuery).data;
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const open = threads.filter(isOpen);
  const replyTo = open.find(({ id }) => id === focusId) ?? null;
  const expand = (id: string) => setExpanded((set) => new Set(set).add(id));

  const toggle = (id: string) =>
    setExpanded((set) => {
      const next = new Set(set);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });

  const send = async (body: string) => {
    if (replyTo) {
      const done = await actions.reply(replyTo.id, body);
      if (done) {
        expand(replyTo.id);
      }
      return done;
    }
    if (!selection) {
      return false;
    }
    const created = await actions.create(
      { type: CommentTargetType.Text, ...selection.range },
      textTargetLabel(title, selection.heading),
      body,
    );
    if (created) {
      onChoose(created.id);
    }
    return created !== null;
  };

  return {
    actions,
    meId: me?.id,
    candidates: members.filter(({ userId }) => userId !== me?.id),
    open,
    resolved: threads.filter((thread) => !isOpen(thread)),
    replyTo,
    canSend: replyTo !== null || selection !== null,
    expanded,
    toggle,
    send,
  };
}

export type TextCommentPanel = ReturnType<typeof useTextCommentPanel>;
