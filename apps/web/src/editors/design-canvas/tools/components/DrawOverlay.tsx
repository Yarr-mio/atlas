import { DrawPreview } from '@/editors/design-canvas/tools/components/DrawPreview';
import type { DrawGesture } from '@/editors/design-canvas/tools/hooks/use-draw';
import { useDrawGesture } from '@/editors/design-canvas/tools/hooks/use-draw-gesture';
import type {
  DesignTool,
  DrawTool,
} from '@/editors/design-canvas/tools/lib/design-tools';
import { passWheel } from '@/editors/design-canvas/tools/lib/pass-wheel';

export interface DrawOverlayProps {
  /** 그리는 도구 · 텍스트 도구 */
  tool: DrawTool | typeof DesignTool.Text;
  onGesture: (gesture: DrawGesture) => void;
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
