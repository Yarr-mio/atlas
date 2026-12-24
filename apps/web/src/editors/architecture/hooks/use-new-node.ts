import { addArchitectureNode } from '@polaris/doc-model';
import type { ArchitectureNodeKind } from '@polaris/schema';
import { useCallback, useRef } from 'react';
import type * as Y from 'yjs';
import { newNodeName, NODE_SIZE } from '@/editors/architecture/lib/node-kinds';
import { type CanvasView, useNodePlacement } from '@/editors/canvas';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

export interface NewNodeInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  select: (id: string) => void;
  rename: (id: string) => void;
}

/** 도구 모음의 종류별 추가: 보이는 빈자리에 노드를 만들고 이름을 바로 고치게 한다 */
export function useNewNode({ doc, undoOrigin, select, rename }: NewNodeInput) {
  const viewRef = useRef<CanvasView>(null);
  const placement = useNodePlacement(viewRef);
  const addNode = useCallback(
    (kind: ArchitectureNodeKind) => {
      const spot = placement.spotFor(NODE_SIZE);
      const added = asUndoStep(undoOrigin, () =>
        addArchitectureNode(
          doc,
          { kind, name: newNodeName(kind) },
          spot,
          undoOrigin,
        ),
      );
      if (added.ok) {
        select(added.id);
        rename(added.id);
        placement.reveal({ ...spot, ...NODE_SIZE });
      }
    },
    [doc, undoOrigin, placement, select, rename],
  );
  return { viewRef, addNode };
}
