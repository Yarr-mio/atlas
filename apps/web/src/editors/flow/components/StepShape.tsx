import type { FlowStepDesign, FlowStepType } from '@polaris/schema';
import type { ReactNode } from 'react';
import { DEFAULT_STROKE_WIDTH, shapeStyle } from '@/editors/canvas';
import { cx } from '@/ui';
import { HALF } from '@/shared/geometry';

/** 선 두께 절반만큼 안쪽에 그려 테두리가 잘리지 않게 한다 */
const INSET = 1;
/** 시스템 처리 양옆 세로줄 · 입출력 기울기 · 수동 입력 윗변 높이 차 · 문서 물결 · 데이터베이스 뚜껑(px) */
const PROCESS_BAR = 12;
const IO_SLANT = 14;
const MANUAL_DROP = 12;
const DOCUMENT_WAVE = 8;
const DATABASE_LID = 10;
const BOX_RADIUS = 6;
const SCREEN_BAR = 10;
/** 문서 아래 물결이 솟는 자리(가로 비율) */
const WAVE_CREST = 0.75;

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
  /** 사용자가 고친 모서리 반경(FL-8). 없으면 도형 기본 */
  readonly radius: number | undefined;
}

const points = (...pairs: readonly (readonly [number, number])[]) =>
  pairs.map(([x, y]) => `${x},${y}`).join(' ');

const SHAPES: Readonly<Record<FlowStepType, (box: Box) => ReactNode>> = {
  screen: (b) => (
    <>
      <rect
        x={b.left}
        y={b.top}
        width={b.width}
        height={b.height}
        rx={b.radius ?? BOX_RADIUS}
      />
      <line
        x1={b.left}
        y1={b.top + SCREEN_BAR}
        x2={b.right}
        y2={b.top + SCREEN_BAR}
      />
    </>
  ),
  action: (b) => (
    <rect
      x={b.left}
      y={b.top}
      width={b.width}
      height={b.height}
      rx={b.radius ?? BOX_RADIUS}
    />
  ),
  decision: (b) => (
    <polygon
      points={points(
        [b.left + b.width / HALF, b.top],
        [b.right, b.top + b.height / HALF],
        [b.left + b.width / HALF, b.bottom],
        [b.left, b.top + b.height / HALF],
      )}
    />
  ),
  start: (b) => (
    <rect
      x={b.left}
      y={b.top}
      width={b.width}
      height={b.height}
      rx={b.radius ?? b.height / HALF}
    />
  ),
  end: (b) => (
    <rect
      x={b.left}
      y={b.top}
      width={b.width}
      height={b.height}
      rx={b.radius ?? b.height / HALF}
    />
  ),
  process: (b) => (
    <>
      <rect
        x={b.left}
        y={b.top}
        width={b.width}
        height={b.height}
        rx={b.radius ?? 0}
      />
      <line
        x1={b.left + PROCESS_BAR}
        y1={b.top}
        x2={b.left + PROCESS_BAR}
        y2={b.bottom}
      />
      <line
        x1={b.right - PROCESS_BAR}
        y1={b.top}
        x2={b.right - PROCESS_BAR}
        y2={b.bottom}
      />
    </>
  ),
  ellipse: (b) => (
    <ellipse
      cx={b.left + b.width / HALF}
      cy={b.top + b.height / HALF}
      rx={b.width / HALF}
      ry={b.height / HALF}
    />
  ),
  io: (b) => (
    <polygon
      points={points(
        [b.left + IO_SLANT, b.top],
        [b.right, b.top],
        [b.right - IO_SLANT, b.bottom],
        [b.left, b.bottom],
      )}
    />
  ),
  document: (b) => (
    <path
      d={`M ${b.left} ${b.top} H ${b.right} V ${b.bottom - DOCUMENT_WAVE} Q ${b.left + b.width * WAVE_CREST} ${b.bottom - DOCUMENT_WAVE * HALF} ${b.left + b.width / HALF} ${b.bottom - DOCUMENT_WAVE} T ${b.left} ${b.bottom - DOCUMENT_WAVE} Z`}
    />
  ),
  database: (b) => (
    <>
      <path
        d={`M ${b.left} ${b.top + DATABASE_LID / HALF} V ${b.bottom - DATABASE_LID / HALF} A ${b.width / HALF} ${DATABASE_LID / HALF} 0 0 0 ${b.right} ${b.bottom - DATABASE_LID / HALF} V ${b.top + DATABASE_LID / HALF}`}
      />
      <ellipse
        cx={b.left + b.width / HALF}
        cy={b.top + DATABASE_LID / HALF}
        rx={b.width / HALF}
        ry={DATABASE_LID / HALF}
      />
    </>
  ),
  manual_input: (b) => (
    <polygon
      points={points(
        [b.left, b.top + MANUAL_DROP],
        [b.right, b.top],
        [b.right, b.bottom],
        [b.left, b.bottom],
      )}
    />
  ),
};

export interface StepShapeProps {
  stepType: FlowStepType;
  width: number;
  height: number;
  /** 연결선 도구로 고른 출발 단계 */
  highlighted: boolean;
  design: FlowStepDesign;
}

/** 단계 유형별 도형(FL-3). 크기는 단계 크기 그대로 */
export function StepShape({
  stepType,
  width,
  height,
  highlighted,
  design,
}: StepShapeProps) {
  const box: Box = {
    left: INSET,
    top: INSET,
    right: width - INSET,
    bottom: height - INSET,
    width: width - INSET * HALF,
    height: height - INSET * HALF,
    radius: design.cornerRadius,
  };
  return (
    <svg
      aria-hidden
      width={width}
      height={height}
      style={{ strokeWidth: DEFAULT_STROKE_WIDTH, ...shapeStyle(design) }}
      className={cx(
        'absolute inset-0 fill-surface',
        highlighted
          ? 'stroke-canvas-connector-selected'
          : 'stroke-border-strong',
      )}
    >
      {SHAPES[stepType](box)}
    </svg>
  );
}
