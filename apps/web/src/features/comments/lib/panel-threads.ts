import {
  type CommentTarget,
  type CommentThread,
  CommentTargetType,
  CommentThreadStatus,
} from '@polaris/schema';
import type {
  BlockCommentMark,
  BlockCommentSpot,
  RowCommentMark,
} from '@/editors/blocks';

/** 창이 열린 곳: 본문 블록 또는 요구사항 행 */
export type CommentFocusTarget =
  | { type: typeof CommentTargetType.Block; spot: BlockCommentSpot }
  | { type: typeof CommentTargetType.Row; itemKey: string };

type BlockThread = CommentThread & {
  target: { type: typeof CommentTargetType.Block; position: string };
};
type RowThread = CommentThread & {
  target: { type: typeof CommentTargetType.Row; itemKey: string };
};

function isBlockThread(thread: CommentThread): thread is BlockThread {
  return thread.target.type === CommentTargetType.Block;
}

function isRowThread(thread: CommentThread): thread is RowThread {
  return thread.target.type === CommentTargetType.Row;
}

const isOpen = ({ status }: CommentThread) =>
  status === CommentThreadStatus.enum.open;

/** 편집기 여백에 줄 표시: 블록 대화마다 위치 · 미해결 여부 */
export function blockMarks(
  threads: readonly CommentThread[],
): BlockCommentMark[] {
  return threads.filter(isBlockThread).map((thread) => ({
    threadId: thread.id,
    position: thread.target.position,
    open: isOpen(thread),
  }));
}

/** 표 행에 줄 표시 */
export function rowMarks(threads: readonly CommentThread[]): RowCommentMark[] {
  return threads.filter(isRowThread).map((thread) => ({
    threadId: thread.id,
    itemKey: thread.target.itemKey,
    open: isOpen(thread),
  }));
}

/** 대화가 달린 곳(링크 · `다음`으로 열 때) */
export function focusOf(thread: CommentThread): CommentFocusTarget {
  return isBlockThread(thread)
    ? {
        type: CommentTargetType.Block,
        spot: { position: thread.target.position, threadIds: [thread.id] },
      }
    : {
        type: CommentTargetType.Row,
        itemKey: isRowThread(thread) ? thread.target.itemKey : '',
      };
}

/** 창에 새 대화를 열 때의 대상 */
export function newThreadTarget(focus: CommentFocusTarget): CommentTarget {
  return focus.type === CommentTargetType.Block
    ? { type: CommentTargetType.Block, position: focus.spot.position }
    : { type: CommentTargetType.Row, itemKey: focus.itemKey };
}

/** 창에 보일 대화: 블록은 여백 버튼이 묶은 대화 + 같은 위치의 대화, 행은 그 행의 대화 */
export function threadsAt(
  threads: readonly CommentThread[],
  focus: CommentFocusTarget,
): CommentThread[] {
  if (focus.type === CommentTargetType.Row) {
    return threads
      .filter(isRowThread)
      .filter((thread) => thread.target.itemKey === focus.itemKey);
  }
  const { spot } = focus;
  return threads
    .filter(isBlockThread)
    .filter(
      (thread) =>
        spot.threadIds.includes(thread.id) ||
        thread.target.position === spot.position,
    );
}

/** `다음`: 창에 없는 다음 미해결 대화(만든 순서, 끝이면 처음으로) */
export function nextOpenThread(
  threads: readonly CommentThread[],
  shown: readonly CommentThread[],
): CommentThread | null {
  const open = threads.filter(isOpen);
  const shownIds = new Set(shown.map(({ id }) => id));
  const lastShown = Math.max(
    -1,
    ...open.flatMap((thread, index) =>
      shownIds.has(thread.id) ? [index] : [],
    ),
  );
  const ordered = [
    ...open.slice(lastShown + 1),
    ...open.slice(0, lastShown + 1),
  ];
  return ordered.find(({ id }) => !shownIds.has(id)) ?? null;
}
