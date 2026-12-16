import {
  type FitViewOptions,
  Panel,
  type PanelPosition,
  useReactFlow,
  useViewportStore,
} from '@xyflow/react';
import { Minus, Plus } from 'lucide-react';
import {
  FIT_VIEW_OPTIONS,
  PERCENT,
  selectZoom,
} from '@/editors/canvas/lib/canvas-config';
import { Button, IconButton } from '@/ui';

/** 전체 보기 버튼 글자(POL-14 · IA-11 · FL-13) */
const FIT_LABEL = '맞춤';

/** 확대 조절(기본 오른쪽 아래): − · 비율 · + · `맞춤`(전체 보기) */
export function CanvasZoomControls({
  position = 'bottom-right',
  fitOptions = FIT_VIEW_OPTIONS,
}: {
  position?: PanelPosition;
  fitOptions?: FitViewOptions;
}) {
  const zoom = useViewportStore(selectZoom);
  const flow = useReactFlow();
  return (
    <Panel position={position}>
      <div className="flex items-center gap-0.5 rounded-card border border-border-subtle bg-surface p-1 shadow-popover">
        <IconButton
          variant="ghost"
          size="sm"
          label="축소"
          icon={<Minus />}
          onClick={() => void flow.zoomOut()}
        />
        <output
          aria-label="확대 비율"
          className="w-12 text-center text-body-sm tabular-nums"
        >
          {Math.round(zoom * PERCENT)}%
        </output>
        <IconButton
          variant="ghost"
          size="sm"
          label="확대"
          icon={<Plus />}
          onClick={() => void flow.zoomIn()}
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void flow.fitView(fitOptions)}
        >
          {FIT_LABEL}
        </Button>
      </div>
    </Panel>
  );
}
