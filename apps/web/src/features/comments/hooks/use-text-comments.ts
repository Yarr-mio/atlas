import {
  type CommentThread,
  CommentTargetType,
  CommentThreadStatus,
} from '@polaris/schema';
import { useMemo, useState } from 'react';
import type * as Y from 'yjs';
import type {
  MarkdownCommentsValue,
  TextSelection,
} from '@/editors/markdown/comments';
import type { CommentDocRef } from '@/features/comments/api/comment-api';
import { useCommentDocRef } from '@/features/comments/hooks/use-comment-doc-ref';
import {
  type CommentFocus,
  useCommentFocus,
} from '@/features/comments/hooks/use-comment-focus';
import { useDocumentComments } from '@/features/comments/hooks/use-document-comments';
import { usePositionSync } from '@/features/comments/hooks/use-position-sync';
import { useVisibleTextThreads } from '@/features/comments/hooks/use-visible-text-threads';
import {
  focusOf,
  type TextThread,
} from '@/features/comments/lib/panel-threads';

const NO_THREADS: readonly CommentThread[] = [];

export interface TextComments {
  docRef: CommentDocRef;
  /** 보일 대화(해결 포함), 본문 순서 */
  threads: TextThread[];
  focus: CommentFocus;
  /** 패널에서 고른 대화. 없으면 null */
  focusId: string | null;
  /** 편집기에서 지금 고른 글 */
  selection: TextSelection | null;
  choose: (threadId: string | null) => void;
  /** 편집기에 주는 것 */
  value: MarkdownCommentsValue;
}

/**
 * 개발 문서 본문 댓글의 상태(W11-07 I01): 대화 읽기 · 링크로 연 대화(`?thread=`) · 숨김(CM-7) ·
 * 되살린 글의 위치 저장 · 편집기에서 고른 글
 */
export function useTextComments(doc: Y.Doc, documentId: string): TextComments {
  const docRef = useCommentDocRef(documentId);
  const loaded = useDocumentComments(docRef);
  const focus = useCommentFocus(loaded);
  usePositionSync(doc, docRef, loaded ?? NO_THREADS);
  const threads = useVisibleTextThreads(doc, loaded ?? NO_THREADS);
  const [selection, setSelection] = useState<TextSelection | null>(null);
  const target = focus.target;
  const focusId =
    target?.type === CommentTargetType.Text ? target.thread.id : null;
  const { setTarget, close } = focus;

  const value = useMemo<MarkdownCommentsValue>(
    () => ({
      marks: threads
        .filter(({ status }) => status === CommentThreadStatus.enum.open)
        .map(({ id, target: range }) => ({ threadId: id, range })),
      focus: focusId,
      open: (threadId) => {
        const thread = threads.find(({ id }) => id === threadId);
        if (thread) {
          setTarget(focusOf(thread));
        }
      },
      select: setSelection,
    }),
    [threads, focusId, setTarget],
  );

  const choose = (threadId: string | null) => {
    const thread = threads.find(({ id }) => id === threadId);
    if (thread) {
      setTarget(focusOf(thread));
    } else {
      close();
    }
  };

  return { docRef, threads, focus, focusId, selection, choose, value };
}
