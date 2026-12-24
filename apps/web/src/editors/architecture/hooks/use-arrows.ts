import {
  addArchitectureArrow,
  type ArchitectureView,
  deleteFixedItem,
  selectCanvasNodes,
} from '@polaris/doc-model';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import { arrowEdges, canConnect } from '@/editors/architecture/lib/arrow-edges';
import type { CanvasConnection, CanvasProps } from '@/editors/canvas';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface ArrowsInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  view: ArchitectureView;
  select: (id: string | null) => void;
}

type ArrowCanvasProps = Pick<
  CanvasProps,
  'edges' | 'onConnect' | 'isValidConnection' | 'onDeleteEdge'
>;

/** 화살표를 캔버스 선 · 잇기 · 지우기 처리기로. 새로 이은 화살표는 골라서 라벨을 바로 적게 한다 */
export function useArrows({ doc, undoOrigin, view, select }: ArrowsInput) {
  const places = useDocSelector(doc, selectCanvasNodes);
  const edges = useMemo(() => arrowEdges(view.arrows, places), [view, places]);
  const connect = useCallback(
    (from: string, to: string): boolean => {
      if (!canConnect(view, from, to)) {
        return false;
      }
      const added = addArchitectureArrow(doc, { from, to }, {}, undoOrigin);
      if (added.ok) {
        select(added.id);
      }
      return added.ok;
    },
    [doc, undoOrigin, view, select],
  );
  const canvas: ArrowCanvasProps = {
    edges,
    isValidConnection: useCallback(
      ({ source, target }: CanvasConnection) =>
        canConnect(view, source, target),
      [view],
    ),
    onConnect: useCallback(
      ({ source, target }: CanvasConnection) => {
        connect(source, target);
      },
      [connect],
    ),
    onDeleteEdge: useCallback(
      (id: string) => {
        deleteFixedItem(doc, id, undoOrigin);
        select(null);
      },
      [doc, undoOrigin, select],
    ),
  };
  return { canvas, connect };
}
