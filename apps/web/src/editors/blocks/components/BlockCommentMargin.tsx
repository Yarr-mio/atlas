import { MessageSquare, MessageSquarePlus } from 'lucide-react';
import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { BlockCommentsValue } from '@/editors/blocks/comments/hooks/block-comments';
import {
  type CommentSpot,
  useCommentSpots,
} from '@/editors/blocks/hooks/use-comment-spots';
import { boxWithinEditor } from '@/editors/blocks/lib/overlay-position';
import { cx, IconButton } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export const ADD_COMMENT_LABEL = '댓글 달기';
/** 편집기 오른쪽 끝과 여백 버튼 사이 */
const MARGIN_GAP = 8;
/** 개수 버튼 높이(h-7) + 창과의 틈 */
const PANEL_OFFSET = 32;

export function commentCountLabel(count: number): string {
  return `댓글 ${count}개`;
}

function topOf(view: EditorView, pos: number): number | null {
  const dom = view.nodeDOM(pos);
  return dom instanceof HTMLElement
    ? boxWithinEditor(view, dom.getBoundingClientRect()).top
    : null;
}

interface SpotButtonProps {
  view: EditorView;
  spot: CommentSpot;
  onOpen: (spot: CommentSpot) => void;
}

/** 미해결 개수 버튼(CM-1): 누르면 그 블록의 창. 가림막 위에 남는다 */
function CountButton({ view, spot, onOpen }: SpotButtonProps) {
  const top = topOf(view, spot.pos);
  const count = spot.marks.filter(({ open }) => open).length;
  if (top === null) {
    return null;
  }
  return (
    <button
      type="button"
      aria-label={commentCountLabel(count)}
      title={commentCountLabel(count)}
      className={cx(
        'absolute z-comment-target inline-flex h-7 items-center gap-1 rounded-control border border-border bg-surface px-2 text-body-sm font-medium text-text hover:bg-surface-hover [&_svg]:size-4',
        FOCUS_RING,
      )}
      style={{ top, left: view.dom.clientWidth + MARGIN_GAP }}
      onClick={() => onOpen(spot)}
    >
      <MessageSquare aria-hidden />
      {count}
    </button>
  );
}

/** 마우스가 오른 블록의 댓글 아이콘. 편집기 오른쪽 끝에 붙여 옮겨 가도 마우스가 떠나지 않는다 */
function AddButton({ view, spot, onOpen }: SpotButtonProps) {
  return (
    <div
      className="absolute"
      style={{
        top: topOf(view, spot.pos) ?? 0,
        left: view.dom.clientWidth,
        paddingLeft: MARGIN_GAP,
      }}
    >
      <IconButton
        variant="ghost"
        size="sm"
        label={ADD_COMMENT_LABEL}
        icon={<MessageSquarePlus />}
        onClick={() => onOpen(spot)}
      />
    </div>
  );
}

export interface BlockCommentMarginProps {
  view: EditorView;
  state: EditorState;
  comments: BlockCommentsValue;
  /** 마우스가 오른 댓글 블록 시작 위치 */
  hovered: number | null;
}

/** 블록 오른쪽 여백(CM-1): 개수 버튼 · 댓글 아이콘, 창이 열린 블록 아래에 댓글 창(C16) */
export function BlockCommentMargin({
  view,
  state,
  comments,
  hovered,
}: BlockCommentMarginProps) {
  const spots = useCommentSpots(view, state, comments, hovered);
  const focusTop = spots.focusPos === null ? null : topOf(view, spots.focusPos);
  return (
    <>
      {spots.counted.map((spot) => (
        <CountButton
          key={spot.marks[0]?.threadId ?? spot.pos}
          view={view}
          spot={spot}
          onOpen={spots.openAt}
        />
      ))}
      {spots.hoverSpot && (
        <AddButton view={view} spot={spots.hoverSpot} onOpen={spots.openAt} />
      )}
      {focusTop !== null && (
        <div
          className="absolute z-comment-panel"
          style={{ top: focusTop + PANEL_OFFSET, right: -MARGIN_GAP }}
        >
          {comments.panel}
        </div>
      )}
    </>
  );
}
