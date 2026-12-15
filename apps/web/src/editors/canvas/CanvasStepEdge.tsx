import {
  BaseEdge,
  EdgeLabelRenderer,
  type EdgeProps,
  getSmoothStepPath,
} from '@xyflow/react';
import { memo } from 'react';
import { useCanvasEdgeActions } from '@/editors/canvas/canvas-edge-context';
import type { CanvasFlowEdge } from '@/editors/canvas/canvas-types';
import { cx } from '@/ui';

/** 직각으로 꺾는 선. 모서리를 둥글리지 않는다 */
const SQUARE_CORNER = 0;

/**
 * 직각 선(사용자 흐름 자동 직각 · FL-7). 연결점 방향으로 나가 직각으로 꺾인다.
 * 텍스트가 있으면 선 가운데에 보이고, 눌러서 선을 고른다
 */
export const CanvasStepEdge = memo(function CanvasStepEdge(
  props: EdgeProps<CanvasFlowEdge>,
) {
  const { id, data, selected, markerEnd } = props;
  const { select } = useCanvasEdgeActions();
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX: props.sourceX,
    sourceY: props.sourceY,
    sourcePosition: props.sourcePosition,
    targetX: props.targetX,
    targetY: props.targetY,
    targetPosition: props.targetPosition,
    borderRadius: SQUARE_CORNER,
  });
  const label = data?.label ?? '';
  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} />
      {label !== '' && (
        <EdgeLabelRenderer>
          <div
            data-testid="canvas-edge-label"
            onClick={() => select(id)}
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            }}
            className={cx(
              'nodrag nopan pointer-events-auto absolute rounded-full border bg-surface px-2 py-0.5 text-caption whitespace-nowrap select-none',
              selected
                ? 'border-canvas-connector-selected text-text-primary'
                : 'border-border text-text-secondary',
            )}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
