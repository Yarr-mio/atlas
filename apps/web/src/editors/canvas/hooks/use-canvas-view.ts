import {
  getViewportForBounds,
  useReactFlow,
  useReactFlowStoreApi,
} from '@xyflow/react';
import { type Ref, useImperativeHandle } from 'react';
import {
  FIT_MAX_ZOOM,
  FIT_VIEW_PADDING,
  FOCUS_DURATION_MS,
  MIN_ZOOM,
} from '@/editors/canvas/lib/canvas-config';
import type {
  CanvasPoint,
  CanvasSize,
} from '@/editors/canvas/lib/canvas-types';

/** 캔버스 좌표의 사각형(px) */
export interface CanvasBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** 편집기가 캔버스 밖(예: 새 표 이름 창)에서 화면을 읽고 옮길 때 쓰는 손잡이 */
export interface CanvasView {
  /** 지금 화면에 보이는 영역(캔버스 좌표) */
  visibleBox(): CanvasBox;
  /** 노드 자리. 아직 재지 않은 노드(화면 밖에서 열린 문서)는 fallback 크기로 본다 */
  nodeBoxes(fallback: CanvasSize): CanvasBox[];
  /** 그 자리가 다 보이지 않으면 화면을 옮겨 보여 준다(전체 보기와 같은 여백 · 최대 배율) */
  reveal(box: CanvasBox): void;
  /** 화면 좌표(clientX · clientY) → 캔버스 좌표(예: 끌어 놓은 자리) */
  toCanvasPoint(client: CanvasPoint): CanvasPoint;
}

const contains = (outer: CanvasBox, inner: CanvasBox): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

/** CanvasView를 ref에 건다. ReactFlowProvider 안에서 부른다 */
export function useCanvasView(ref: Ref<CanvasView> | undefined): void {
  const flow = useReactFlow();
  const { viewportStore } = useReactFlowStoreApi();
  useImperativeHandle(ref, () => {
    const visibleBox = (): CanvasBox => {
      const { width, height } = viewportStore.getState();
      const { x, y, zoom } = flow.getViewport();
      return {
        x: -x / zoom,
        y: -y / zoom,
        width: width / zoom,
        height: height / zoom,
      };
    };
    return {
      visibleBox,
      toCanvasPoint: (client) => flow.screenToFlowPosition(client),
      nodeBoxes: (fallback) =>
        flow.getNodes().map((node) => ({
          ...node.position,
          width: node.measured?.width ?? node.width ?? fallback.width,
          height: node.measured?.height ?? node.height ?? fallback.height,
        })),
      reveal: (box) => {
        if (contains(visibleBox(), box)) {
          return;
        }
        const { width, height } = viewportStore.getState();
        void flow.setViewport(
          getViewportForBounds(
            box,
            width,
            height,
            MIN_ZOOM,
            FIT_MAX_ZOOM,
            FIT_VIEW_PADDING,
          ),
          { duration: FOCUS_DURATION_MS },
        );
      },
    };
  }, [flow, viewportStore]);
}
