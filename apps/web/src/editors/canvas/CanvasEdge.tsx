import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import { memo, useCallback } from 'react';
import type {
  CanvasFlowEdge,
  CanvasPoint,
} from '@/editors/canvas/canvas-types';
import { CanvasEdgeLabel } from '@/editors/canvas/CanvasEdgeLabel';
import {
  curvePath,
  EDGE_MIDDLE,
  edgeCurve,
  pointAt,
} from '@/editors/canvas/edge-geometry';
import { useEdgeShape } from '@/editors/canvas/use-edge-shape';

/** 양 끝점(●) 반지름(px) */
const END_RADIUS = 4;

/** 손잡이(◆)를 선 위 점에 둔다. 회전은 자리를 옮긴 뒤에 해야 자리가 돌지 않는다 */
const diamondAt = (point: CanvasPoint) => ({
  transform: `translate(-50%, -50%) translate(${point.x}px, ${point.y}px) rotate(45deg)`,
});

function EdgeEnds({ points }: { points: readonly CanvasPoint[] }) {
  return points.map((point, index) => (
    <circle
      key={index}
      data-testid="canvas-edge-end"
      cx={point.x}
      cy={point.y}
      r={END_RADIUS}
      className="pointer-events-none fill-canvas-connector-selected"
    />
  ));
}

/**
 * 캔버스 선(POL-15): 연결점 방향 곡선 + 이름. 고르면 양 끝점(●) · 가운데 손잡이(◆)가 나온다.
 * 끝점 끌기는 React Flow 다시 잇기(onReconnect)가 맡는다
 */
export const CanvasEdge = memo(function CanvasEdge(
  props: EdgeProps<CanvasFlowEdge>,
) {
  const { id, data, selected, markerEnd, markerStart } = props;
  const { sourceX, sourceY, sourcePosition } = props;
  const { targetX, targetY, targetPosition } = props;
  const curveOf = useCallback(
    (bend: CanvasPoint) =>
      edgeCurve(
        { point: { x: sourceX, y: sourceY }, side: sourcePosition },
        { point: { x: targetX, y: targetY }, side: targetPosition },
        bend,
      ),
    [sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition],
  );
  const shape = useEdgeShape(id, data, curveOf);
  const curve = curveOf(shape.bend);
  return (
    <>
      <BaseEdge
        id={id}
        path={curvePath(curve)}
        markerEnd={markerEnd}
        markerStart={markerStart}
      />
      {selected && <EdgeEnds points={[curve.start, curve.end]} />}
      <EdgeLabelRenderer>
        {selected && shape.editable && (
          <div
            aria-label="곡선 손잡이"
            data-testid="canvas-edge-bend"
            onPointerDown={shape.dragHandle}
            style={diamondAt(pointAt(curve, EDGE_MIDDLE))}
            className="nodrag nopan pointer-events-auto absolute size-2.5 cursor-move border-2 border-canvas-connector-selected bg-surface"
          />
        )}
        <CanvasEdgeLabel
          id={id}
          label={data?.label ?? ''}
          selected={selected === true}
          at={pointAt(curve, shape.labelAt)}
          onDragStart={shape.dragLabel}
        />
      </EdgeLabelRenderer>
    </>
  );
});
