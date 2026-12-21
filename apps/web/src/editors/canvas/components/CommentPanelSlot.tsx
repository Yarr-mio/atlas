import type { ReactNode } from 'react';
import type { PinPoint } from '@/editors/canvas/lib/comment-pins';

/** 핀과 창 사이 */
const PANEL_GAP = 16;
/** 댓글 창 폭(C16 w-90) */
export const COMMENT_PANEL_WIDTH = 360;

export interface CommentPanelSlotProps {
  point: PinPoint;
  /** 층 폭. 오른쪽에 자리가 없으면 핀 왼쪽에 둔다 */
  width: number;
  panel: ReactNode;
}

/** 열린 핀 옆의 댓글 창(C16) */
export function CommentPanelSlot({
  point,
  width,
  panel,
}: CommentPanelSlotProps) {
  const right = point.x + PANEL_GAP;
  const left =
    right + COMMENT_PANEL_WIDTH > width
      ? Math.max(0, point.x - PANEL_GAP - COMMENT_PANEL_WIDTH)
      : right;
  return (
    <div
      className="nodrag nopan nowheel pointer-events-auto absolute"
      style={{ left, top: Math.max(0, point.y - PANEL_GAP) }}
    >
      {panel}
    </div>
  );
}
