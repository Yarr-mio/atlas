import type { CommentThread } from '@polaris/schema';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import {
  isTextRangeRemoved,
  resolveTextRange,
} from '@/editors/markdown/comments';
import {
  isTextThread,
  type TextThread,
} from '@/features/comments/lib/panel-threads';
import { useDocSelector } from '@/shared/collab';

const SEPARATOR = '\n';

/** 지금 자리를 모르면 맨 뒤 */
const UNKNOWN_START = Number.MAX_SAFE_INTEGER;

/** 보일 대화 id를 본문 순서로. 같으면 같은 글이라 다시 그리지 않는다 */
function visibleIds(doc: Y.Doc, threads: readonly TextThread[]): string {
  return threads
    .filter(({ target }) => !isTextRangeRemoved(doc, target))
    .map((thread) => ({
      id: thread.id,
      from: resolveTextRange(doc, thread.target)?.from ?? UNKNOWN_START,
    }))
    .sort((a, b) => a.from - b.from)
    .map(({ id }) => id)
    .join(SEPARATOR);
}

/**
 * 개발 문서 글 범위 대화 중 보일 것(W11-07 · CM-7): 댓글 단 글을 모두 지운 대화는 빠지고(서버에는 남음)
 * ⌘Z로 되살리면 다시 보인다. 본문에 나오는 순서로 준다
 */
export function useVisibleTextThreads(
  doc: Y.Doc,
  threads: readonly CommentThread[],
): TextThread[] {
  const texts = useMemo(() => threads.filter(isTextThread), [threads]);
  const select = useCallback(
    (current: Y.Doc) => visibleIds(current, texts),
    [texts],
  );
  const ids = useDocSelector(doc, select);
  return useMemo(() => {
    const byId = new Map(texts.map((thread) => [thread.id, thread]));
    return (ids ? ids.split(SEPARATOR) : []).flatMap((id) => {
      const thread = byId.get(id);
      return thread ? [thread] : [];
    });
  }, [ids, texts]);
}
