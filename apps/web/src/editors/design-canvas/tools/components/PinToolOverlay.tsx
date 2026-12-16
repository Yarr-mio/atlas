import type { PointerEvent } from 'react';
import { passWheel } from '@/editors/design-canvas/tools/lib/pass-wheel';

const NODE_SELECTOR = '.react-flow__node';
const NODE_ID_ATTRIBUTE = 'data-id';
const PRIMARY_BUTTON = 0;

export interface PinToolOverlayProps {
  /** 누른 자리의 맨 위 노드 */
  onPick: (nodeId: string) => void;
}

/** 덮개 아래에서 눌린 맨 위 노드(그려진 모양만 눌리는 노드 규칙을 그대로 따른다) */
function nodeUnder(event: PointerEvent<HTMLDivElement>): string | null {
  const overlay = event.currentTarget;
  for (const element of document.elementsFromPoint(
    event.clientX,
    event.clientY,
  )) {
    const id = overlay.contains(element)
      ? null
      : element.closest(NODE_SELECTOR)?.getAttribute(NODE_ID_ATTRIBUTE);
    if (id) {
      return id;
    }
  }
  return null;
}

/** 번호 핀 도구(N, DS-2)를 고른 동안 캔버스를 덮고, 누른 요소를 알린다 */
export function PinToolOverlay({ onPick }: PinToolOverlayProps) {
  return (
    <div
      data-testid="pin-tool-overlay"
      className="nodrag nopan absolute inset-0 z-canvas-overlay cursor-crosshair touch-none"
      onPointerDown={(event) => {
        const id = event.button === PRIMARY_BUTTON ? nodeUnder(event) : null;
        if (id) {
          event.preventDefault();
          onPick(id);
        }
      }}
      onWheel={passWheel}
    />
  );
}
