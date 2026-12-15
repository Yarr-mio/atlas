import type { FlowCanvasView } from '@polaris/doc-model';
import { useMemo } from 'react';
import { CanvasEdgeRoute, type CanvasEdgeView } from '@/editors/canvas';
import { edgeHandles } from '@/editors/flow/edge-handles';

/** 흐름 연결선 → 캔버스 직각 선. 두 단계 자리로 연결점 쪽을 고른다(자동 직각) */
export function useFlowEdges(canvas: FlowCanvasView): CanvasEdgeView[] {
  return useMemo(() => {
    const steps = new Map(canvas.steps.map((step) => [step.id, step]));
    return canvas.edges.flatMap((edge) => {
      const from = steps.get(edge.from);
      const to = steps.get(edge.to);
      if (!from || !to) {
        return [];
      }
      const handles = edgeHandles(from, to);
      return [
        {
          id: edge.id,
          source: edge.from,
          sourceHandle: handles.source,
          target: edge.to,
          targetHandle: handles.target,
          label: edge.title,
          route: CanvasEdgeRoute.Step,
        },
      ];
    });
  }, [canvas]);
}
