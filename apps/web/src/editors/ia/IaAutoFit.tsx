import {
  useReactFlow,
  useViewportStore,
  type Viewport,
  type ViewportStore,
} from '@xyflow/react';
import { useEffect, useRef } from 'react';
import { FIT_VIEW_OPTIONS } from '@/editors/canvas';

/** 같은 화면으로 볼 위치 · 배율 차이 */
const SAME_VIEW = 0.5;
const SAME_ZOOM = 0.001;

const selectSize = (state: ViewportStore) => `${state.width}x${state.height}`;

const sameView = (a: Viewport, b: Viewport) =>
  Math.abs(a.x - b.x) < SAME_VIEW &&
  Math.abs(a.y - b.y) < SAME_VIEW &&
  Math.abs(a.zoom - b.zoom) < SAME_ZOOM;

/**
 * 캔버스 크기가 바뀌면(창 · 오른쪽 패널) 전체 보기를 다시 맞춘다(IA-11).
 * 사용자가 화면을 옮기거나 확대하면 마지막으로 맞춘 화면과 달라지므로 그때부터는 두지 않는다. Canvas 안에서 그린다
 */
export function IaAutoFit() {
  const flow = useReactFlow();
  const size = useViewportStore(selectSize);
  const fitted = useRef<Viewport | null>(null);
  useEffect(() => {
    if (fitted.current && !sameView(flow.getViewport(), fitted.current)) {
      return;
    }
    void flow.fitView(FIT_VIEW_OPTIONS).then(() => {
      fitted.current = flow.getViewport();
    });
  }, [size, flow]);
  return null;
}
