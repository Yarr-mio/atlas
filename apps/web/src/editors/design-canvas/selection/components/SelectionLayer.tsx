import type { ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { useViewport, type Viewport } from '@xyflow/react';
import { type CSSProperties, useRef } from 'react';
import {
  HANDLE_ATTRIBUTE,
  LINE_END_ATTRIBUTE,
  type Marquee,
  type SelectionGestureInput,
  useSelectionGesture,
} from '@/editors/design-canvas/selection/hooks/use-selection-gesture';
import {
  endpointAt,
  LineEnd,
} from '@/editors/design-canvas/selection/lib/endpoint';
import {
  absoluteBoxes,
  type Box,
  topSelected,
  unionBox,
} from '@/editors/design-canvas/selection/lib/geometry';
import {
  RESIZE_HANDLES,
  type ResizeHandle,
} from '@/editors/design-canvas/selection/lib/resize';
import {
  type Guide,
  GuideAxis,
} from '@/editors/design-canvas/selection/lib/snap';
import { PERCENT } from '@/editors/canvas';
import { cx } from '@/ui';

const HALF = 2;
// 리뷰(2026-12-17): 따로 두던 PERCENT를 canvas 것으로, Math.round만 감싸던 round를 지우고 Math.round를 바로 쓴다
const LINE_TYPES: ReadonlySet<string> = new Set([
  ScreenNodeType.enum.line,
  ScreenNodeType.enum.arrow,
]);

/** 손잡이 자리(상자 비율)와 커서 */
const HANDLE_AT: Readonly<Record<ResizeHandle, readonly [number, number]>> = {
  nw: [0, 0],
  n: [1 / HALF, 0],
  ne: [1, 0],
  e: [1, 1 / HALF],
  se: [1, 1],
  s: [1 / HALF, 1],
  sw: [0, 1],
  w: [0, 1 / HALF],
};
const HANDLE_CURSOR: Readonly<Record<ResizeHandle, string>> = {
  nw: 'cursor-nwse-resize',
  se: 'cursor-nwse-resize',
  ne: 'cursor-nesw-resize',
  sw: 'cursor-nesw-resize',
  n: 'cursor-ns-resize',
  s: 'cursor-ns-resize',
  e: 'cursor-ew-resize',
  w: 'cursor-ew-resize',
};

const HANDLE_CLASS =
  'pointer-events-auto absolute size-2 -translate-1/2 border border-canvas-selection bg-surface';

/** 캔버스 상자 → 캔버스 화면(React Flow 바탕) 안 자리 */
function onScreen(box: Box, { x, y, zoom }: Viewport): CSSProperties {
  return {
    left: box.x * zoom + x,
    top: box.y * zoom + y,
    width: box.width * zoom,
    height: box.height * zoom,
  };
}

interface ChromeProps {
  box: Box;
  viewport: Viewport;
}

/** 묶음 선택 테두리 · 변 · 모서리 손잡이(CV-13) · 아래 크기 표시(CV+2) */
function SelectionBox({ box, viewport }: ChromeProps) {
  const style = onScreen(box, viewport);
  return (
    <div
      data-testid="selection-box"
      className="absolute border border-canvas-selection"
      style={style}
    >
      {RESIZE_HANDLES.map((handle) => {
        const [fx, fy] = HANDLE_AT[handle];
        return (
          <span
            key={handle}
            {...{ [HANDLE_ATTRIBUTE]: handle }}
            className={cx(HANDLE_CLASS, HANDLE_CURSOR[handle])}
            style={{ left: `${fx * PERCENT}%`, top: `${fy * PERCENT}%` }}
          />
        );
      })}
      <span
        data-testid="selection-size"
        className="absolute top-full left-1/2 mt-1.5 -translate-x-1/2 rounded-sm bg-canvas-selection px-1 text-caption whitespace-nowrap text-text-inverse"
      >
        {`${Math.round(box.width)} × ${Math.round(box.height)}`}
      </span>
    </div>
  );
}

/** 직선 · 화살표 하나만 고르면 두 끝점 손잡이(CV-13) */
function LineEnds({
  line,
  box,
  viewport,
}: ChromeProps & { line: ScreenNodeView }) {
  return [LineEnd.Start, LineEnd.End].map((end) => {
    const at = endpointAt(line, box, end);
    return at ? (
      <span
        key={end}
        {...{ [LINE_END_ATTRIBUTE]: String(end) }}
        className={cx(HANDLE_CLASS, 'cursor-move rounded-full')}
        style={{
          left: at.x * viewport.zoom + viewport.x,
          top: at.y * viewport.zoom + viewport.y,
        }}
      />
    ) : null;
  });
}

/** 범위 상자와 놓으면 고를 노드 미리 강조(CV-10) */
function MarqueeView({
  marquee,
  boxes,
  viewport,
}: {
  marquee: Marquee;
  boxes: ReadonlyMap<string, Box>;
  viewport: Viewport;
}) {
  return (
    <>
      {marquee.picked.flatMap((id) => {
        const each = boxes.get(id);
        return each
          ? [
              <div
                key={id}
                data-testid="marquee-pick"
                className="absolute outline-2 outline-canvas-selection"
                style={onScreen(each, viewport)}
              />,
            ]
          : [];
      })}
      <div
        data-testid="marquee"
        className="absolute border border-canvas-selection bg-canvas-selection/10"
        style={onScreen(marquee.range, viewport)}
      />
    </>
  );
}

/** 가이드 선 굵기(화면 px) */
const GUIDE_THICKNESS = 1;

/** 붙은 정렬 가이드 선(CV-12): 세로선 · 가로선 */
function GuideLines({
  guides,
  viewport,
}: {
  guides: readonly Guide[];
  viewport: Viewport;
}) {
  return guides.map((guide) => {
    const vertical = guide.axis === GuideAxis.X;
    const box: Box = vertical
      ? { x: guide.at, y: guide.from, width: 0, height: guide.to - guide.from }
      : { x: guide.from, y: guide.at, width: guide.to - guide.from, height: 0 };
    return (
      <div
        key={`${guide.axis}:${guide.at}`}
        data-testid="snap-guide"
        className="absolute bg-canvas-guide"
        style={{
          ...onScreen(box, viewport),
          [vertical ? 'width' : 'height']: GUIDE_THICKNESS,
        }}
      />
    );
  });
}

/** 고른 것의 테두리 상자와, 직선 · 화살표 하나만 골랐으면 그 선 */
function chromeOf(
  shown: readonly ScreenNodeView[],
  selectedIds: ReadonlySet<string>,
) {
  const boxes = absoluteBoxes(shown);
  const picked = topSelected(shown, selectedIds);
  const box = unionBox(picked.flatMap((node) => boxes.get(node.id) ?? []));
  const [only] = picked;
  const line =
    picked.length === 1 && only && LINE_TYPES.has(only.type) ? only : undefined;
  return { boxes, box, line, lineBox: line ? boxes.get(line.id) : undefined };
}

export interface SelectionLayerProps extends SelectionGestureInput {
  /** 끄는 중 미리보기를 덮은 노드(그릴 자리) */
  shown: readonly ScreenNodeView[];
  /** 선택 테두리를 그릴 노드. 복제 끌기 중이면 복사본 미리보기 */
  outlinedIds: ReadonlySet<string>;
}

/**
 * 선택 도구 층(공통 캔버스 panels): 포인터로 고르기 · 범위 선택 · 옮기기 · 크기(useSelectionGesture)를 받고,
 * 범위 상자 · 고를 노드 미리 강조 · 선택 테두리 · 손잡이 · 크기 표시를 그린다
 */
export function SelectionLayer({
  shown,
  outlinedIds,
  ...gesture
}: SelectionLayerProps) {
  const layer = useRef<HTMLDivElement>(null);
  const { marquee, guides } = useSelectionGesture(layer, gesture);
  const viewport = useViewport();
  const { boxes, box, line, lineBox } = chromeOf(shown, outlinedIds);
  const chrome = marquee ? null : line && lineBox ? (
    <LineEnds line={line} box={lineBox} viewport={viewport} />
  ) : box ? (
    <SelectionBox box={box} viewport={viewport} />
  ) : null;
  return (
    <div
      ref={layer}
      className="pointer-events-none absolute inset-0 z-[5] overflow-hidden"
    >
      {marquee && (
        <MarqueeView marquee={marquee} boxes={boxes} viewport={viewport} />
      )}
      <GuideLines guides={guides} viewport={viewport} />
      {chrome}
    </div>
  );
}
