import type { CanvasNodeView } from '@polaris/doc-model';
import type { Dimensions, XYPosition } from '@xyflow/react';
import {
  CANVAS_DRAG_HANDLE_CLASS,
  CANVAS_NODE_TYPE,
} from '@/editors/canvas/lib/canvas-config';
import type {
  CanvasEdgeView,
  CanvasFlowNode,
  CanvasSize,
} from '@/editors/canvas/lib/canvas-types';
import { handleIds, type NodeSpan } from '@/editors/canvas/lib/edge-sides';

/** 문서에 없는, 이 화면에만 있는 노드 상태 */
export interface NodeLocal {
  /** React Flow가 잰 크기. 노드 객체에 돌려줘야 노드가 보인다 */
  readonly measured?: Dimensions;
  /** 끄는 중 위치. 끌기가 끝나면 문서에 쓰고 지운다 */
  readonly dragging?: XYPosition;
}

export type NodeLocals = ReadonlyMap<string, NodeLocal>;

/** 노드 id → 선이 붙은 연결점 id */
export type NodeHandles = ReadonlyMap<string, readonly string[]>;

const NO_HANDLES: readonly string[] = [];

/** 선 끝 연결점을 노드별로 모은다(단순 상자가 같은 id의 연결점을 둔다). 한 쌍이면 둘 다 */
export function handlesByNode(
  edges: readonly Pick<
    CanvasEdgeView,
    'source' | 'sourceHandle' | 'target' | 'targetHandle'
  >[],
): NodeHandles {
  const byNode = new Map<string, Set<string>>();
  const add = (node: string, handle: CanvasEdgeView['sourceHandle']) => {
    const ids = byNode.get(node) ?? new Set<string>();
    for (const id of handleIds(handle)) {
      ids.add(id);
    }
    if (ids.size > 0) {
      byNode.set(node, ids);
    }
  };
  for (const edge of edges) {
    add(edge.source, edge.sourceHandle);
    add(edge.target, edge.targetHandle);
  }
  return new Map([...byNode].map(([node, ids]) => [node, [...ids].sort()]));
}

/** 노드 id → 가로 자리(선 끝 쪽 고르기). 크기를 아직 모르는 노드는 뺀다 */
export function nodeSpans(
  nodes: readonly CanvasFlowNode[],
): ReadonlyMap<string, NodeSpan> {
  const spans = new Map<string, NodeSpan>();
  for (const node of nodes) {
    const width = node.measured?.width ?? node.data.size?.width;
    if (width !== undefined) {
      spans.set(node.id, { x: node.position.x, width });
    }
  }
  return spans;
}

function storedSize(view: CanvasNodeView): CanvasSize | undefined {
  return view.width === undefined || view.height === undefined
    ? undefined
    : { width: view.width, height: view.height };
}

function toFlowNode(
  view: CanvasNodeView,
  local: NodeLocal | undefined,
  selected: boolean,
  handles: readonly string[],
): CanvasFlowNode {
  const size = storedSize(view);
  return {
    id: view.id,
    type: CANVAS_NODE_TYPE,
    position: local?.dragging ?? { x: view.x, y: view.y },
    data: { size: size ?? local?.measured, handles },
    selected,
    deletable: false,
    dragHandle: `.${CANVAS_DRAG_HANDLE_CLASS}`,
    ...(size ?? {}),
    ...(local?.measured ? { measured: local.measured } : {}),
  };
}

function sameSize(a?: Partial<CanvasSize>, b?: Partial<CanvasSize>): boolean {
  return a?.width === b?.width && a?.height === b?.height;
}

function sameNode(a: CanvasFlowNode, b: CanvasFlowNode): boolean {
  return (
    a.position.x === b.position.x &&
    a.position.y === b.position.y &&
    a.selected === b.selected &&
    sameSize(a.data.size, b.data.size) &&
    sameSize(a.measured, b.measured) &&
    a.data.handles.join() === b.data.handles.join()
  );
}

/**
 * 문서 노드 + 화면 상태 → React Flow 노드. 바뀌지 않은 노드는 지난 객체를 그대로 돌려준다.
 * React Flow는 객체가 같으면 노드를 다시 그리지 않으므로 하나를 끌 때 나머지는 그대로다
 */
export function createFlowNodeBuilder() {
  let previous = new Map<string, CanvasFlowNode>();
  return (
    views: readonly CanvasNodeView[],
    locals: NodeLocals,
    selected: ReadonlySet<string>,
    handles: NodeHandles,
  ): CanvasFlowNode[] => {
    const next = new Map<string, CanvasFlowNode>();
    const nodes = views.map((view) => {
      const built = toFlowNode(
        view,
        locals.get(view.id),
        selected.has(view.id),
        handles.get(view.id) ?? NO_HANDLES,
      );
      const kept = previous.get(view.id);
      const node = kept && sameNode(kept, built) ? kept : built;
      next.set(view.id, node);
      return node;
    });
    previous = next;
    return nodes;
  };
}
