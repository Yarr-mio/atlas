import type {
  FlowEdgeView,
  FlowNoteView,
  FlowStepView,
} from '@polaris/doc-model';
import { createContext, useContext } from 'react';
import type * as Y from 'yjs';
import type { FlowTool } from '@/editors/flow/lib/flow-tools';
import type { UndoOrigin } from '@/shared/undo';

/** 이름 · 글을 그 자리에서 고치는 중인 항목. initial은 바로 타자로 시작한 첫 글자(FL-5) */
export interface FlowEditing {
  readonly id: string;
  readonly initial?: string;
}

/** 캔버스 노드가 읽고 부르는 편집기 상태 */
export interface FlowEditorContextValue {
  readonly doc: Y.Doc;
  readonly undoOrigin: UndoOrigin;
  readonly steps: ReadonlyMap<string, FlowStepView>;
  readonly notes: ReadonlyMap<string, FlowNoteView>;
  readonly edges: readonly FlowEdgeView[];
  readonly tool: FlowTool;
  readonly editing: FlowEditing | null;
  readonly startEditing: (editing: FlowEditing) => void;
  /** 편집을 마친다: 글(저장) 또는 null(취소) */
  readonly finishEditing: (value: string | null) => void;
  /** 연결선 도구로 고른 출발 단계(FL-7) */
  readonly connectorStart: string | null;
  readonly pickConnector: (stepId: string) => void;
}

export const FlowEditorContext = createContext<FlowEditorContextValue | null>(
  null,
);

export function useFlowEditor(): FlowEditorContextValue {
  const value = useContext(FlowEditorContext);
  if (!value) {
    throw new Error('FlowEditorContext 밖에서 불렀다');
  }
  return value;
}
