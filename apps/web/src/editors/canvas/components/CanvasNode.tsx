import {
  Handle,
  type NodeProps,
  Position,
  useUpdateNodeInternals,
  useViewportStore,
  type ViewportStore,
} from '@xyflow/react';
import { memo, useEffect, useRef } from 'react';
import {
  LOD_FALLBACK_SIZE,
  LOD_ZOOM,
  selectZoom,
} from '@/editors/canvas/lib/canvas-config';
import { useRenderCanvasNode } from '@/editors/canvas/hooks/canvas-render-context';
import type { CanvasFlowNode } from '@/editors/canvas/lib/canvas-types';
import { cx } from '@/ui';

const isBelowLod = (state: ViewportStore) => selectZoom(state) < LOD_ZOOM;

const SELECTED_RING = 'rounded-card ring-2 ring-canvas-selection';

/**
 * 축소 배율에서는 내용 대신 같은 크기의 단순 상자(LOD). 노드마다 DOM 하나라 전체 보기가 가볍다.
 * 선이 붙은 연결점은 상자 오른쪽 가운데에 보이지 않게 모아 둬서, 한 번도 크게 그리지 않은 노드에도 선이 보인다
 */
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
    >
      {node.data.handles.map((id) => (
        <Handle
          key={id}
          id={id}
          type="source"
          position={Position.Right}
          isConnectable={false}
          className="invisible"
        />
      ))}
    </div>
  );
}

export const CanvasNode = memo(function CanvasNode(
  props: NodeProps<CanvasFlowNode>,
) {
  const simple = useViewportStore(isBelowLod);
  const render = useRenderCanvasNode();
  const updateNodeInternals = useUpdateNodeInternals();
  // 단순 상자 ↔ 내용이 바뀌면 크기가 같아도 연결점 자리가 바뀌므로 다시 잰다.
  // 처음 그릴 때는 React Flow가 재므로 건너뛴다(처음부터 다시 재면 첫 전체 보기가 어긋난다)
  const wasSimple = useRef(simple);
  useEffect(() => {
    if (wasSimple.current !== simple) {
      wasSimple.current = simple;
      updateNodeInternals(props.id);
    }
  }, [simple, props.id, updateNodeInternals]);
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
