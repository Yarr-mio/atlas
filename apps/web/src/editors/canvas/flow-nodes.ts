import type { CanvasNodeView } from '@polaris/doc-model';
import type { Dimensions, XYPosition } from '@xyflow/react';
import {
  CANVAS_DRAG_HANDLE_CLASS,
  CANVAS_NODE_TYPE,
} from '@/editors/canvas/canvas-config';
import type { CanvasFlowNode, CanvasSize } from '@/editors/canvas/canvas-types';

/** 문서에 없는, 이 화면에만 있는 노드 상태 */
export interface NodeLocal {
  /** React Flow가 잰 크기. 노드 객체에 돌려줘야 노드가 보인다 */
  readonly measured?: Dimensions;
  /** 끄는 중 위치. 끌기가 끝나면 문서에 쓰고 지운다 */
  readonly dragging?: XYPosition;
}

export type NodeLocals = ReadonlyMap<string, NodeLocal>;

function storedSize(view: CanvasNodeView): CanvasSize | undefined {
  return view.width === undefined || view.height === undefined
    ? undefined
    : { width: view.width, height: view.height };
}

function toFlowNode(
  view: CanvasNodeView,
  local: NodeLocal | undefined,
  selected: boolean,
): CanvasFlowNode {
  const size = storedSize(view);
  return {
    id: view.id,
    type: CANVAS_NODE_TYPE,
    position: local?.dragging ?? { x: view.x, y: view.y },
    data: { size: size ?? local?.measured },
    selected,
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
    sameSize(a.measured, b.measured)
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
    selectedId: string | null,
  ): CanvasFlowNode[] => {
    const next = new Map<string, CanvasFlowNode>();
    const nodes = views.map((view) => {
      const built = toFlowNode(
        view,
        locals.get(view.id),
        view.id === selectedId,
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
