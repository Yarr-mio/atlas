import type { CanvasNodeView } from '@polaris/doc-model';
import {
  useReactFlow,
  useViewportStore,
  type Viewport,
  type ViewportStore,
} from '@xyflow/react';
import { useEffect, useMemo, useRef } from 'react';
import { FIT_VIEW_OPTIONS } from '@/editors/canvas';

/** 같은 화면으로 볼 위치 · 배율 차이 */
const SAME_VIEW = 0.5;
const SAME_ZOOM = 0.001;

const selectSize = (state: ViewportStore) => `${state.width}x${state.height}`;

/** 계층도가 차지하는 자리. 이름만 바뀌면 그대로라 다시 맞추지 않는다 */
const layoutBounds = (layout: readonly CanvasNodeView[]) => {
  const xs = layout.map((box) => box.x);
  const ys = layout.map((box) => box.y);
  return `${Math.min(...xs)},${Math.min(...ys)},${Math.max(...xs)},${Math.max(...ys)}`;
};

const sameView = (a: Viewport, b: Viewport) =>
  Math.abs(a.x - b.x) < SAME_VIEW &&
  Math.abs(a.y - b.y) < SAME_VIEW &&
  Math.abs(a.zoom - b.zoom) < SAME_ZOOM;

/**
 * 캔버스 크기(창 · 오른쪽 패널)나 계층도 자리(항목 추가 · 삭제)가 바뀌면 전체 보기를 다시 맞춘다(IA-11).
 * 사용자가 화면을 옮기거나 확대하면 마지막으로 맞춘 화면과 달라지므로 그때부터는 두지 않는다. Canvas 안에서 그린다
 */
export function IaAutoFit({ layout }: { layout: readonly CanvasNodeView[] }) {
  const flow = useReactFlow();
  const size = useViewportStore(selectSize);
  const bounds = useMemo(() => layoutBounds(layout), [layout]);
  const fitted = useRef<Viewport | null>(null);
  useEffect(() => {
    if (fitted.current && !sameView(flow.getViewport(), fitted.current)) {
      return;
    }
    void flow.fitView(FIT_VIEW_OPTIONS).then(() => {
      fitted.current = flow.getViewport();
    });
  }, [size, bounds, flow]);
  return null;
}
