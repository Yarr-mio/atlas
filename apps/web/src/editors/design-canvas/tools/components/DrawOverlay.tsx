import type { WheelEvent } from 'react';
import { DrawPreview } from '@/editors/design-canvas/tools/components/DrawPreview';
import type { DrawGesture } from '@/editors/design-canvas/tools/hooks/use-draw';
import { useDrawGesture } from '@/editors/design-canvas/tools/hooks/use-draw-gesture';
import type {
  DesignTool,
  DrawTool,
} from '@/editors/design-canvas/tools/lib/design-tools';

const PANE_SELECTOR = '.react-flow__pane';

export interface DrawOverlayProps {
  /** 그리는 도구 · 텍스트 도구 */
  tool: DrawTool | typeof DesignTool.Text;
  onGesture: (gesture: DrawGesture) => void;
}

/** 휠은 아래 캔버스로 넘겨 그리는 도구를 고른 채로도 화면 이동 · 확대가 된다 */
function passWheel(event: WheelEvent<HTMLDivElement>) {
  event.currentTarget.parentElement
    ?.querySelector(PANE_SELECTOR)
    ?.dispatchEvent(new globalThis.WheelEvent(event.type, event.nativeEvent));
}

/** 그리기 도구를 고른 동안 캔버스를 덮어 포인터를 받는다(노드 위에서도 그린다). 놓으면 캔버스 좌표로 한 번 알린다 */
export function DrawOverlay({ tool, onGesture }: DrawOverlayProps) {
  const { preview, handlers } = useDrawGesture(onGesture);
  return (
    <div
      data-testid="draw-overlay"
      className="nodrag nopan absolute inset-0 z-canvas-overlay cursor-crosshair touch-none"
      {...handlers}
      onWheel={passWheel}
    >
      <DrawPreview tool={tool} points={preview} />
    </div>
  );
}
