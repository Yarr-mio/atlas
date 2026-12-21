import type { CommentThread } from '@polaris/schema';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useCallback, useEffect, useState } from 'react';
import {
  type CommentFocusTarget,
  focusOf,
} from '@/features/comments/lib/panel-threads';
import { useExpiringState } from '@/shared/use-expiring-state';

const MISSING_NOTICE_MS = 4000;

export interface CommentFocus {
  /** 창이 열린 곳. 없으면 null */
  target: CommentFocusTarget | null;
  setTarget: (target: CommentFocusTarget | null) => void;
  close: () => void;
  /** 링크의 댓글이 없다(CM-6 "링크의 댓글을 찾을 수 없습니다") */
  missing: boolean;
  dismiss: () => void;
}

/**
 * 댓글 창이 열린 곳(CM-4). 주소 `?thread=<id>`(댓글 링크 CM-6 · 받은함 멘션)는 대화를 받은 뒤 한 번 보고,
 * 대화가 있으면 그 블록 · 행의 창을 열고, 없으면 안내를 띄운 뒤 주소에서 뺀다
 */
export function useCommentFocus(
  threads: readonly CommentThread[] | undefined,
): CommentFocus {
  const { thread } = useSearch({ strict: false });
  const navigate = useNavigate();
  const [target, setTarget] = useState<CommentFocusTarget | null>(null);
  const [seen, setSeen] = useState<string | null>(null);
  const [missing, setMissing] = useExpiringState<true>(MISSING_NOTICE_MS);
  const pending = threads && thread ? thread : null;
  if (pending !== seen) {
    setSeen(pending);
    const found = threads?.find(({ id }) => id === pending);
    if (found) {
      setTarget(focusOf(found));
    } else if (pending) {
      setMissing(true);
    }
  }
  useEffect(() => {
    if (pending) {
      void navigate({
        to: '.',
        replace: true,
        search: (prev) => ({ ...prev, thread: undefined }),
      });
    }
  }, [pending, navigate]);
  const close = useCallback(() => setTarget(null), []);
  const dismiss = useCallback(() => setMissing(undefined), [setMissing]);
  return { target, setTarget, close, missing: missing === true, dismiss };
}
