import {
  BaseEdge,
  EdgeLabelRenderer,
  type EdgeProps,
  getBezierPath,
  getSmoothStepPath,
} from '@xyflow/react';
import { memo, type PointerEvent } from 'react';
import { useCanvasEdgeActions } from '@/editors/canvas/hooks/canvas-edge-context';
import {
  type CanvasEdgeData,
  CanvasEdgeRoute,
  type CanvasFlowEdge,
  type CanvasPoint,
} from '@/editors/canvas/lib/canvas-types';
import {
  diamondAt,
  EdgeEnds,
} from '@/editors/canvas/components/CanvasEdgeMarks';
import { useStepBend } from '@/editors/canvas/hooks/use-step-bend';
import { cx } from '@/ui';

/** 직각으로 꺾는 선. 모서리를 둥글리지 않는다 */
const SQUARE_CORNER = 0;
const NO_DATA: CanvasEdgeData = {
  label: '',
  bend: undefined,
  labelAt: undefined,
  route: CanvasEdgeRoute.Step,
};
/** 텍스트와 가운데 손잡이 사이 틈(px) */
const LABEL_GAP = 6;

type PathOf = (
  props: EdgeProps<CanvasFlowEdge>,
  bend: CanvasPoint,
) => {
  path: string;
  center: CanvasPoint;
};

const ends = (props: EdgeProps<CanvasFlowEdge>) => ({
  sourceX: props.sourceX,
  sourceY: props.sourceY,
  sourcePosition: props.sourcePosition,
  targetX: props.targetX,
  targetY: props.targetY,
  targetPosition: props.targetPosition,
});

/** 직각 선. 가운데 꺾임은 기본 자리에서 bend만큼 옮긴다 */
const stepPath: PathOf = (props, bend) => {
  const [, defaultX, defaultY] = getSmoothStepPath(ends(props));
  const [path, x, y] = getSmoothStepPath({
    ...ends(props),
    borderRadius: SQUARE_CORNER,
    centerX: defaultX + bend.x,
    centerY: defaultY + bend.y,
  });
  return { path, center: { x, y } };
};

const smoothPath: PathOf = (props) => {
  const [path, x, y] = getBezierPath(ends(props));
  return { path, center: { x, y } };
};

function EdgeText({
  id,
  label,
  selected,
  at,
}: {
  id: string;
  label: string;
  selected: boolean;
  at: CanvasPoint;
}) {
  const { select } = useCanvasEdgeActions();
  if (label === '') {
    return null;
  }
  return (
    <div
      data-testid="canvas-edge-label"
      onClick={() => select(id)}
      style={{
        transform: `translate(-50%, -100%) translate(${at.x}px, ${at.y - LABEL_GAP}px)`,
      }}
      className={cx(
        'nodrag nopan pointer-events-auto absolute rounded-full border bg-surface px-2 py-0.5 text-caption whitespace-nowrap select-none',
        selected
          ? 'border-canvas-connector-selected text-text-accent'
          : 'border-border text-text-secondary',
      )}
    >
      {label}
    </div>
  );
}

/** 직각 선 가운데 꺾임 손잡이(◆) */
function BendHandle({
  at,
  onPointerDown,
}: {
  at: CanvasPoint;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
}) {
  return (
    <div
      aria-label="꺾임 손잡이"
      data-testid="canvas-edge-bend"
      onPointerDown={onPointerDown}
      style={diamondAt(at)}
      className="nodrag nopan pointer-events-auto absolute size-2.5 cursor-move border-2 border-canvas-connector-selected bg-surface"
    />
  );
}

/**
 * 사용자 흐름 선(FL-7 · FL-9): 직각(자동 직각 · 가로 우선 · 세로 우선) 또는 부드러운 선.
 * 고르면 양 끝점(●)이 나오고, 직각 선은 가운데 손잡이(◆)를 끌어 꺾임을 옮긴다. 텍스트가 없으면 글자가 없다
 */
export const CanvasStepEdge = memo(function CanvasStepEdge(
  props: EdgeProps<CanvasFlowEdge>,
) {
  const { id, selected = false, markerEnd } = props;
  const data = props.data ?? NO_DATA;
  const step = data.route !== CanvasEdgeRoute.Smooth;
  const shape = useStepBend(id, data.bend);
  const { path, center } = (step ? stepPath : smoothPath)(props, shape.bend);
  const bendable = selected && step && shape.editable;
  const ends = [
    { x: props.sourceX, y: props.sourceY },
    { x: props.targetX, y: props.targetY },
  ];
  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} />
      {selected && <EdgeEnds points={ends} />}
      <EdgeLabelRenderer>
        {bendable && <BendHandle at={center} onPointerDown={shape.drag} />}
        <EdgeText id={id} label={data.label} selected={selected} at={center} />
      </EdgeLabelRenderer>
    </>
  );
});
