import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { useEffect } from 'react';
import type {
  BlockCommentMark,
  BlockCommentsValue,
} from '@/editors/blocks/comments/hooks/block-comments';
import {
  encodeBlockPosition,
  groupByBlock,
  resolveBlockPosition,
} from '@/editors/blocks/lib/comment-blocks';
import { setCommentFocus } from '@/editors/blocks/lib/comment-focus-plugin';

/** 여백 버튼 하나의 블록 */
export interface CommentSpot {
  pos: number;
  marks: readonly BlockCommentMark[];
}

export interface CommentSpots {
  /** 미해결 대화가 있는 블록(개수 버튼) */
  counted: CommentSpot[];
  /** 댓글 아이콘을 띄울 블록. 개수 버튼 · 열린 창이 있는 블록이면 null */
  hoverSpot: CommentSpot | null;
  /** 창이 열린 블록 */
  focusPos: number | null;
  openAt: (spot: CommentSpot) => void;
}

function focusPosOf(
  state: EditorState,
  comments: BlockCommentsValue,
  groups: Map<number, BlockCommentMark[]>,
): number | null {
  const { focus } = comments;
  if (!focus) {
    return null;
  }
  for (const [pos, marks] of groups) {
    if (marks.some(({ threadId }) => focus.threadIds.includes(threadId))) {
      return pos;
    }
  }
  return resolveBlockPosition(state, focus.position);
}

/**
 * 이 편집기 안 댓글 블록(CM-1): 대화를 블록마다 묶고, 창이 열린 블록을 가림막 위로 띄워 화면 안으로 옮긴다(CM-4a)
 */
export function useCommentSpots(
  view: EditorView,
  state: EditorState,
  comments: BlockCommentsValue,
  hovered: number | null,
): CommentSpots {
  const groups = groupByBlock(state, comments.marks);
  const focusPos = focusPosOf(state, comments, groups);

  useEffect(() => {
    setCommentFocus(view, focusPos);
    const dom = focusPos === null ? null : view.nodeDOM(focusPos);
    if (dom instanceof HTMLElement) {
      dom.scrollIntoView({ block: 'nearest' });
    }
  }, [view, focusPos]);

  const counted = [...groups]
    .map(([pos, marks]) => ({ pos, marks }))
    .filter(({ marks }) => marks.some(({ open }) => open));
  const hoverSpot =
    hovered !== null &&
    hovered !== focusPos &&
    !counted.some(({ pos }) => pos === hovered)
      ? { pos: hovered, marks: groups.get(hovered) ?? [] }
      : null;

  const openAt = ({ pos, marks }: CommentSpot) => {
    const position = encodeBlockPosition(state, pos) ?? marks[0]?.position;
    if (position) {
      comments.open({
        position,
        threadIds: marks.map(({ threadId }) => threadId),
      });
    }
  };

  return { counted, hoverSpot, focusPos, openAt };
}
