import { type CommentThread, CommentTargetType } from '@polaris/schema';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import { isBlockRemoved } from '@/editors/blocks/comments';
import type { CommentFocusTarget } from '@/features/comments/lib/panel-threads';
import { useDocSelector } from '@/shared/collab';

/** base64에는 줄바꿈이 없어 위치 묶음의 구분자로 쓴다 */
const SEPARATOR = '\n';

function blockPositions(
  threads: readonly CommentThread[],
  target: CommentFocusTarget | null,
): string[] {
  const positions = threads.flatMap(({ target: at }) =>
    at.type === CommentTargetType.Block ? [at.position] : [],
  );
  if (target?.type === CommentTargetType.Block) {
    positions.push(target.spot.position);
  }
  return [...new Set(positions)];
}

/** 지운 블록의 위치(CM-7). 문서가 바뀔 때 다시 보고, 같으면 같은 글이라 다시 그리지 않는다 */
function useRemovedPositions(
  doc: Y.Doc,
  positions: readonly string[],
): ReadonlySet<string> {
  const key = positions.join(SEPARATOR);
  const select = useCallback(
    (current: Y.Doc) =>
      key
        .split(SEPARATOR)
        .filter((position) => position && isBlockRemoved(current, position))
        .join(SEPARATOR),
    [key],
  );
  const removed = useDocSelector(doc, select);
  return useMemo(
    () => new Set(removed ? removed.split(SEPARATOR) : []),
    [removed],
  );
}

export interface VisibleComments {
  threads: CommentThread[];
  target: CommentFocusTarget | null;
}

/**
 * 지운 블록의 대화를 숨긴다(CM-7, W10 결정 3): 여백 개수 · 창 목록 · `다음`에서 빠지고,
 * 창이 열린 블록이 지워지면 창도 닫힌 것으로 본다. 서버에는 남고 ⌘Z로 블록을 되살리면 다시 보인다
 */
export function useVisibleComments(
  doc: Y.Doc,
  threads: readonly CommentThread[],
  target: CommentFocusTarget | null,
): VisibleComments {
  const removed = useRemovedPositions(doc, blockPositions(threads, target));
  const hidden = (position: string) => removed.has(position);
  return {
    threads: threads.filter(
      ({ target: at }) =>
        at.type !== CommentTargetType.Block || !hidden(at.position),
    ),
    target:
      target?.type === CommentTargetType.Block && hidden(target.spot.position)
        ? null
        : target,
  };
}
