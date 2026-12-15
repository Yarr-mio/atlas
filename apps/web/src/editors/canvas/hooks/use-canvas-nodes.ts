import {
  type CanvasNodeView,
  selectCanvasNodes,
  setCanvasRect,
} from '@polaris/doc-model';
import type {
  DimensionChange,
  NodeChangeset,
  PositionChange,
} from '@xyflow/react';
import { useCallback, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import type { CanvasNodeInput } from '@/editors/canvas/lib/canvas-options';
import type { CanvasFlowNode } from '@/editors/canvas/lib/canvas-types';
import {
  createFlowNodeBuilder,
  type NodeHandles,
  type NodeLocal,
  type NodeLocals,
} from '@/editors/canvas/lib/flow-nodes';
import { useDocSelector } from '@/shared/collab';

const DIMENSIONS = 'dimensions';
const POSITION = 'position';

function withLocal(
  locals: NodeLocals,
  dimensions: readonly DimensionChange[],
  positions: readonly PositionChange[],
): NodeLocals {
  const next = new Map(locals);
  const update = (id: string, patch: Partial<NodeLocal>) =>
    next.set(id, { ...next.get(id), ...patch });
  for (const change of dimensions) {
    if (change.dimensions) {
      update(change.id, { measured: change.dimensions });
    }
  }
  for (const change of positions) {
    update(change.id, {
      dragging: change.dragging ? change.position : undefined,
    });
  }
  return next;
}

/**
 * 캔버스 노드: 위치는 문서(doc-model)가 원본이고 React Flow는 controlled로 그린다.
 * 끄는 중에는 화면에만 두고, 끌기 끝 · 방향키 이동은 setCanvasRect로 문서에 쓴다.
 * 여러 노드를 함께 옮기면 한 트랜잭션이라 실행 취소 한 번에 돌아온다
 */
export interface CanvasNodesInput {
  doc: Y.Doc;
  selectedIds: ReadonlySet<string>;
  /** 자동 배치 노드(예: IA 계층도). 주면 문서 위치 대신 그리고 위치를 문서에 쓰지 않는다 */
  layout?: readonly CanvasNodeView[];
  handles: NodeHandles;
  /** 그릴 노드. 기본은 위치가 있는 모든 항목 */
  selectNodes?: (doc: Y.Doc) => readonly CanvasNodeInput[];
  /** 레이어 트리로 그린다(CanvasNodeOptions.layered) */
  layered?: boolean;
  origin?: unknown;
}

export function useCanvasNodes({
  doc,
  selectedIds,
  layout,
  handles,
  selectNodes = selectCanvasNodes,
  layered = false,
  origin,
}: CanvasNodesInput) {
  const stored: readonly CanvasNodeInput[] = useDocSelector(doc, selectNodes);
  const views = layout ?? stored;
  const [locals, setLocals] = useState<NodeLocals>(() => new Map());
  const build = useMemo(() => createFlowNodeBuilder(), []);
  const nodes = useMemo(
    () => build({ views, locals, selected: selectedIds, handles, layered }),
    [build, views, locals, selectedIds, handles, layered],
  );

  const onNodesChange = useCallback(
    (changes: NodeChangeset<CanvasFlowNode>) => {
      const dimensions = changes.getByType(DIMENSIONS);
      const positions = changes.getByType(POSITION);
      if (dimensions.length === 0 && positions.length === 0) {
        return;
      }
      doc.transact(() => {
        for (const change of positions) {
          if (!layout && !change.dragging && change.position) {
            setCanvasRect(doc, change.id, change.position, origin);
          }
        }
      }, origin);
      setLocals((current) => withLocal(current, dimensions, positions));
    },
    [doc, origin, layout],
  );

  return { nodes, onNodesChange };
}
