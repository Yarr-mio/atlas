import {
  type Connection,
  type EdgeChangeset,
  MarkerType,
  type NodeChangeset,
} from '@xyflow/react';
import type { CanvasNodeView } from '@polaris/doc-model';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import type { CanvasNodeInput } from '@/editors/canvas/lib/canvas-options';
import {
  CANVAS_EDGE_TYPE,
  CANVAS_STEP_EDGE_TYPE,
} from '@/editors/canvas/lib/canvas-config';
import {
  type CanvasConnection,
  CanvasEdgeRoute,
  type CanvasEdgeView,
  type CanvasFlowEdge,
  type CanvasFlowNode,
} from '@/editors/canvas/lib/canvas-types';
import {
  type EdgeSides,
  facingSides,
  handleOf,
} from '@/editors/canvas/lib/edge-sides';
import { handlesByNode, nodeSpans } from '@/editors/canvas/lib/flow-nodes';
import { useCanvasNodes } from '@/editors/canvas/hooks/use-canvas-nodes';
import {
  type CanvasSelectionInput,
  useCanvasSelection,
} from '@/editors/canvas/hooks/use-canvas-selection';
import { useConnectClickGuard } from '@/editors/canvas/hooks/use-connect-click-guard';
import { useConnectionCancel } from '@/editors/canvas/hooks/use-connection-cancel';

const SELECT = 'select';
const REMOVE = 'remove';
const ARROW = { type: MarkerType.ArrowClosed } as const;

export interface CanvasFlowInput {
  doc: Y.Doc;
  edges: readonly CanvasEdgeView[];
  /** 자동 배치 노드. 주면 문서 위치 대신 쓴다 */
  nodes?: readonly CanvasNodeView[];
  onConnect?: (connection: CanvasConnection) => void;
  /** 선 끝을 다른 연결점에 놓았다(POL-15). 빈 곳에 놓으면 부르지 않아 제자리다 */
  onReconnect?: (edgeId: string, connection: CanvasConnection) => void;
  /** 고른 선을 Delete · Backspace로 지운다 */
  onDeleteEdge?: (edgeId: string) => void;
  selection?: CanvasSelectionInput;
  /** 그릴 노드. 기본은 위치가 있는 모든 항목 */
  selectNodes?: (doc: Y.Doc) => readonly CanvasNodeInput[];
  /** 레이어 트리로 그린다 */
  layered?: boolean;
  origin?: unknown;
}

const EDGE_TYPE_OF: Readonly<Record<CanvasEdgeRoute, CanvasFlowEdge['type']>> =
  {
    [CanvasEdgeRoute.Curve]: CANVAS_EDGE_TYPE,
    [CanvasEdgeRoute.Step]: CANVAS_STEP_EDGE_TYPE,
    [CanvasEdgeRoute.Smooth]: CANVAS_STEP_EDGE_TYPE,
  };

function toFlowEdge(
  edge: CanvasEdgeView,
  selected: boolean,
  sides: EdgeSides,
): CanvasFlowEdge {
  const route = edge.route ?? CanvasEdgeRoute.Curve;
  const sourceHandle = handleOf(edge.sourceHandle, sides.source);
  const targetHandle = handleOf(edge.targetHandle, sides.target);
  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    ...(sourceHandle === undefined ? {} : { sourceHandle }),
    ...(targetHandle === undefined ? {} : { targetHandle }),
    type: EDGE_TYPE_OF[route],
    data: {
      label: edge.label ?? '',
      bend: edge.bend,
      labelAt: edge.labelAt,
      route,
    },
    selected,
    reconnectable: selected,
    markerEnd: ARROW,
    ...(edge.bothWays ? { markerStart: ARROW } : {}),
  };
}

const toConnection = (connection: Connection): CanvasConnection => ({
  source: connection.source,
  sourceHandle: connection.sourceHandle ?? null,
  target: connection.target,
  targetHandle: connection.targetHandle ?? null,
});

/** React Flow 선. 양옆 한 쌍 끝은 두 노드 가로 자리로 쪽을 고른다(D11) */
function useFlowEdges(
  edges: readonly CanvasEdgeView[],
  nodes: readonly CanvasFlowNode[],
  selectedIds: ReadonlySet<string>,
): CanvasFlowEdge[] {
  const spans = useMemo(() => nodeSpans(nodes), [nodes]);
  return useMemo(
    () =>
      edges.map((edge) =>
        toFlowEdge(
          edge,
          selectedIds.has(edge.id),
          facingSides(spans.get(edge.source), spans.get(edge.target)),
        ),
      ),
    [edges, selectedIds, spans],
  );
}

/** 문서 노드(또는 자동 배치 노드) → React Flow 노드. 선이 붙은 연결점을 노드마다 둔다 */
function useFlowNodes(
  input: CanvasFlowInput,
  selectedIds: ReadonlySet<string>,
) {
  const { doc, edges, origin } = input;
  const handles = useMemo(() => handlesByNode(edges), [edges]);
  return useCanvasNodes({
    doc,
    layout: input.nodes,
    selectedIds,
    handles,
    origin,
    ...(input.selectNodes ? { selectNodes: input.selectNodes } : {}),
    ...(input.layered ? { layered: true } : {}),
  });
}

/** React Flow에 넘길 노드 · 선 · 변경 처리기. 문서 쓰기와 하나 선택을 묶는다 */
export function useCanvasFlow(input: CanvasFlowInput) {
  const { edges, onConnect, onReconnect, onDeleteEdge } = input;
  const { selectedIds, select, onSelectionChanges } = useCanvasSelection(
    input.selection,
  );
  const { nodes, onNodesChange } = useFlowNodes(input, selectedIds);
  const flowEdges = useFlowEdges(edges, nodes, selectedIds);
  const cancel = useConnectionCancel();
  const guardClick = useConnectClickGuard();
  const handleNodesChange = useCallback(
    (changes: NodeChangeset<CanvasFlowNode>) => {
      onNodesChange(changes);
      onSelectionChanges(changes.getByType(SELECT));
    },
    [onNodesChange, onSelectionChanges],
  );
  const handleEdgesChange = useCallback(
    (changes: EdgeChangeset<CanvasFlowEdge>) => {
      onSelectionChanges(changes.getByType(SELECT));
      for (const change of changes.getByType(REMOVE)) {
        onDeleteEdge?.(change.id);
      }
    },
    [onSelectionChanges, onDeleteEdge],
  );
  const { consumeCancelled } = cancel;
  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!consumeCancelled()) {
        onConnect?.(toConnection(connection));
      }
    },
    [onConnect, consumeCancelled],
  );
  const handleReconnect = useCallback(
    (edge: CanvasFlowEdge, connection: Connection) =>
      onReconnect?.(edge.id, toConnection(connection)),
    [onReconnect],
  );
  return {
    select,
    flow: {
      nodes,
      edges: flowEdges,
      onNodesChange: handleNodesChange,
      onEdgesChange: handleEdgesChange,
      onConnect: handleConnect,
      onConnectStart: cancel.onConnectStart,
      onConnectEnd: guardClick,
      ...(onReconnect ? { onReconnect: handleReconnect } : {}),
    },
  };
}
