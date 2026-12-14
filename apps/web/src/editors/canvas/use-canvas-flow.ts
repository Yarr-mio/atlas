import type {
  Connection,
  Edge,
  EdgeChangeset,
  NodeChangeset,
} from '@xyflow/react';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import type {
  CanvasConnection,
  CanvasEdgeView,
  CanvasFlowNode,
} from '@/editors/canvas/canvas-types';
import { useCanvasNodes } from '@/editors/canvas/use-canvas-nodes';
import { useCanvasSelection } from '@/editors/canvas/use-canvas-selection';

const SELECT = 'select';

export interface CanvasFlowInput {
  doc: Y.Doc;
  edges: readonly CanvasEdgeView[];
  onConnect?: (connection: CanvasConnection) => void;
  origin?: unknown;
}

/** React Flow에 넘길 노드 · 선 · 변경 처리기. 문서 쓰기와 하나 선택을 묶는다 */
export function useCanvasFlow({
  doc,
  edges,
  onConnect,
  origin,
}: CanvasFlowInput) {
  const { selectedId, onSelectionChanges } = useCanvasSelection();
  const { nodes, onNodesChange } = useCanvasNodes(doc, selectedId, origin);
  const flowEdges = useMemo<Edge[]>(
    () => edges.map((edge) => ({ ...edge, selected: edge.id === selectedId })),
    [edges, selectedId],
  );
  const handleNodesChange = useCallback(
    (changes: NodeChangeset<CanvasFlowNode>) => {
      onNodesChange(changes);
      onSelectionChanges(changes.getByType(SELECT));
    },
    [onNodesChange, onSelectionChanges],
  );
  const handleEdgesChange = useCallback(
    (changes: EdgeChangeset) => onSelectionChanges(changes.getByType(SELECT)),
    [onSelectionChanges],
  );
  const handleConnect = useCallback(
    (connection: Connection) => onConnect?.(connection),
    [onConnect],
  );
  return {
    nodes,
    edges: flowEdges,
    onNodesChange: handleNodesChange,
    onEdgesChange: handleEdgesChange,
    onConnect: handleConnect,
  };
}
