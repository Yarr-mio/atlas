import type { PointerEvent, WheelEvent } from 'react';
import type { PinPoint } from '@/editors/canvas/lib/comment-pins';

const PRIMARY_BUTTON = 0;
const PANE_SELECTOR = '.react-flow__pane';

export const COMMENT_TOOL_OVERLAY_TEST_ID = 'canvas-comment-tool';

export interface CommentToolOverlayProps {
  /** 누른 자리(화면 좌표)와 그 아래 맨 위 요소의 노드 id. 요소가 아니면 null */
  onPick: (client: PinPoint, nodeId: string | null) => void;
  /** 그 자리의 노드 id(캔버스 · 미리보기가 다르게 찾는다) */
  nodeAt: (client: PinPoint) => string | null;
}

/** 휠은 아래 캔버스로 넘겨 도구를 고른 채로도 화면 이동 · 확대가 된다 */
function passWheel(event: WheelEvent<HTMLDivElement>) {
  event.currentTarget.parentElement
    ?.closest('.react-flow')
    ?.querySelector(PANE_SELECTOR)
    ?.dispatchEvent(new globalThis.WheelEvent(event.type, event.nativeEvent));
}

/** 댓글 도구(C)를 고른 동안 덮고, 누른 요소 · 자리를 알린다(CM-1b) */
export function CommentToolOverlay({
  onPick,
  nodeAt,
}: CommentToolOverlayProps) {
  return (
    <div
      data-testid={COMMENT_TOOL_OVERLAY_TEST_ID}
      aria-hidden
      className="nodrag nopan pointer-events-auto absolute inset-0 cursor-crosshair touch-none"
      onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== PRIMARY_BUTTON) {
          return;
        }
        event.preventDefault();
        const client = { x: event.clientX, y: event.clientY };
        onPick(client, nodeAt(client));
      }}
      onWheel={passWheel}
    />
  );
}
