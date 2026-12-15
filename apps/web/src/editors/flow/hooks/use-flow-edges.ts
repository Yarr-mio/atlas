import type { FlowCanvasView } from '@polaris/doc-model';
import { FlowEdgeRoute } from '@polaris/schema';
import { useMemo } from 'react';
import { CanvasEdgeRoute, type CanvasEdgeView } from '@/editors/canvas';
import { routeHandles } from '@/editors/flow/lib/edge-handles';

/** 흐름 경로 → 캔버스 선 모양. 부드러운 선만 곡선, 나머지는 직각 */
const CANVAS_ROUTE: Readonly<Record<FlowEdgeRoute, CanvasEdgeRoute>> = {
  [FlowEdgeRoute.enum.orthogonal]: CanvasEdgeRoute.Step,
  [FlowEdgeRoute.enum.horizontal]: CanvasEdgeRoute.Step,
  [FlowEdgeRoute.enum.vertical]: CanvasEdgeRoute.Step,
  [FlowEdgeRoute.enum.smooth]: CanvasEdgeRoute.Smooth,
};

/** 흐름 연결선 → 캔버스 선. 경로 종류와 두 단계 자리로 연결점 쪽을 고른다 */
export function useFlowEdges(canvas: FlowCanvasView): CanvasEdgeView[] {
  return useMemo(() => {
    const steps = new Map(canvas.steps.map((step) => [step.id, step]));
    return canvas.edges.flatMap((edge) => {
      const from = steps.get(edge.from);
      const to = steps.get(edge.to);
      if (!from || !to) {
        return [];
      }
      const handles = routeHandles(edge.route, from, to);
      return [
        {
          id: edge.id,
          source: edge.from,
          sourceHandle: handles.source,
          target: edge.to,
          targetHandle: handles.target,
          label: edge.title,
          route: CANVAS_ROUTE[edge.route],
          ...(edge.bend ? { bend: edge.bend } : {}),
        },
      ];
    });
  }, [canvas]);
}
