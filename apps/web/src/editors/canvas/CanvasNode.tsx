import {
  type NodeProps,
  useViewportStore,
  type ViewportStore,
} from '@xyflow/react';
import { memo } from 'react';
import {
  LOD_FALLBACK_SIZE,
  LOD_ZOOM,
  selectZoom,
} from '@/editors/canvas/canvas-config';
import { useRenderCanvasNode } from '@/editors/canvas/canvas-render-context';
import type { CanvasFlowNode } from '@/editors/canvas/canvas-types';
import { cx } from '@/ui';

const isBelowLod = (state: ViewportStore) => selectZoom(state) < LOD_ZOOM;

const SELECTED_RING = 'rounded-card ring-2 ring-canvas-selection';

/** 축소 배율에서는 내용 대신 같은 크기의 단순 상자(LOD). 노드마다 DOM 하나라 전체 보기가 가볍다 */
function SimpleBox({ node }: { node: NodeProps<CanvasFlowNode> }) {
  const size = node.data.size ?? LOD_FALLBACK_SIZE;
  return (
    <div
      data-testid="canvas-simple-node"
      style={{ width: size.width, height: size.height }}
      className={cx(
        'rounded-card border border-border bg-surface',
        node.selected && SELECTED_RING,
      )}
    />
  );
}

export const CanvasNode = memo(function CanvasNode(
  props: NodeProps<CanvasFlowNode>,
) {
  const simple = useViewportStore(isBelowLod);
  const render = useRenderCanvasNode();
  if (simple) {
    return <SimpleBox node={props} />;
  }
  return (
    <div
      data-testid="canvas-node"
      className={cx(props.selected && SELECTED_RING)}
    >
      {render(props.id)}
    </div>
  );
});
