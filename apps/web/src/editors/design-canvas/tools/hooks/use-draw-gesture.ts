import type { ScreenPoint } from '@polaris/doc-model';
import { useReactFlow } from '@xyflow/react';
import { type PointerEvent, useRef, useState } from 'react';
import type { DrawGesture } from '@/editors/design-canvas/tools/hooks/use-draw';
import { distance } from '@/editors/design-canvas/tools/lib/draw-geometry';
import { DRAG_START_DISTANCE } from '@/editors/design-canvas/lib/drag-start';

const PRIMARY_BUTTON = 0;

interface Stroke {
  /** 덮개 기준 화면 점(미리보기) */
  readonly screen: ScreenPoint[];
  /** 캔버스 점(문서) */
  readonly canvas: ScreenPoint[];
}

type OverlayEvent = PointerEvent<HTMLDivElement>;

function local(event: OverlayEvent): ScreenPoint {
  const box = event.currentTarget.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

/**
 * 덮개 위 포인터 한 번(누름 → 끌기 → 놓음)을 캔버스 좌표 끌기로 바꾼다. 끄는 동안 화면 점을 미리보기로 준다.
 * React Flow 안에서 부른다
 */
export function useDrawGesture(onGesture: (gesture: DrawGesture) => void) {
  const { screenToFlowPosition } = useReactFlow();
  const [preview, setPreview] = useState<readonly ScreenPoint[]>([]);
  const stroke = useRef<Stroke | null>(null);
  const canvasOf = (event: OverlayEvent) =>
    screenToFlowPosition({ x: event.clientX, y: event.clientY });
  const clear = () => {
    stroke.current = null;
    setPreview([]);
  };
  const onPointerDown = (event: OverlayEvent) => {
    if (event.button !== PRIMARY_BUTTON) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    stroke.current = { screen: [local(event)], canvas: [canvasOf(event)] };
  };
  const onPointerMove = (event: OverlayEvent) => {
    const current = stroke.current;
    if (current) {
      current.screen.push(local(event));
      current.canvas.push(canvasOf(event));
      setPreview([...current.screen]);
    }
  };
  const onPointerUp = (event: OverlayEvent) => {
    const current = stroke.current;
    clear();
    const [start] = current?.canvas ?? [];
    const [startScreen] = current?.screen ?? [];
    if (!current || !start || !startScreen) {
      return;
    }
    const end = canvasOf(event);
    const moved = distance(startScreen, local(event)) >= DRAG_START_DISTANCE;
    onGesture({
      start,
      end: moved ? end : null,
      path: [...current.canvas, end],
    });
  };
  return {
    preview,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: clear,
    },
  };
}
