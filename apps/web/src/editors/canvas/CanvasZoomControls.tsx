import { Panel, useReactFlow, useViewportStore } from '@xyflow/react';
import { Minus, Plus } from 'lucide-react';
import {
  FIT_VIEW_OPTIONS,
  PERCENT,
  selectZoom,
} from '@/editors/canvas/canvas-config';
import { Button, IconButton } from '@/ui';

const DEFAULT_FIT_LABEL = '전체 보기';

/** 오른쪽 아래 확대 조절: − · 비율 · + · 전체 보기(POL-14, 사용자 흐름은 `맞춤` FL-13) */
export function CanvasZoomControls({
  fitLabel = DEFAULT_FIT_LABEL,
}: {
  fitLabel?: string;
}) {
  const zoom = useViewportStore(selectZoom);
  const flow = useReactFlow();
  return (
    <Panel position="bottom-right">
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
          onClick={() => void flow.fitView(FIT_VIEW_OPTIONS)}
        >
          {fitLabel}
        </Button>
      </div>
    </Panel>
  );
}
