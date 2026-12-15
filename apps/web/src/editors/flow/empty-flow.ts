import type { FlowCanvasView } from '@polaris/doc-model';

/** 시작 단계 하나뿐인 빈 흐름인지(C24) */
export const isEmptyFlow = ({ steps, edges, notes }: FlowCanvasView): boolean =>
  steps.length <= 1 && edges.length === 0 && notes.length === 0;
