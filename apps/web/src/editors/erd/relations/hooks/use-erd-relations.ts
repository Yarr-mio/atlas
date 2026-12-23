import {
  addErdRelation,
  deleteFixedItem,
  selectCanvasNodes,
} from '@polaris/doc-model';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import type { CanvasConnection, CanvasProps } from '@/editors/canvas';
import type { ErdModel } from '@/editors/erd/lib/erd-model';
import {
  connectionEnds,
  relationEdge,
  type RelationEnds,
  relationEnds,
} from '@/editors/erd/relations/lib/relation-ends';
import type { UndoOrigin } from '@/shared/undo';
import { useDocSelector } from '@/shared/collab';

export interface ErdRelationsInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  model: ErdModel;
  select: (id: string | null) => void;
}

type RelationCanvasProps = Pick<
  CanvasProps,
  'edges' | 'onConnect' | 'isValidConnection' | 'onDeleteEdge'
>;

/** 관계선을 캔버스 선 · 잇기 · 지우기 처리기로. 새로 이은 선은 골라서 속성을 바로 고치게 한다 */
export function useErdRelations({
  doc,
  undoOrigin,
  model,
  select,
}: ErdRelationsInput) {
  const nodes = useDocSelector(doc, selectCanvasNodes);
  const edges = useMemo(() => {
    const leftOf = new Map(nodes.map(({ id, x }) => [id, x]));
    return model.relations.map((each) => relationEdge(each, model, leftOf));
  }, [model, nodes]);
  const add = useCallback(
    (ends: RelationEnds | null): boolean => {
      const added = ends && addErdRelation(doc, ends, {}, undoOrigin);
      if (added?.ok) {
        select(added.id);
      }
      return added?.ok === true;
    },
    [doc, undoOrigin, select],
  );
  const connect = useCallback(
    (start: string, end: string) => add(relationEnds(model, start, end)),
    [add, model],
  );
  const canvas: RelationCanvasProps = {
    edges,
    isValidConnection: useCallback(
      (connection: CanvasConnection) =>
        connectionEnds(model, connection) !== null,
      [model],
    ),
    onConnect: useCallback(
      (connection: CanvasConnection) => {
        add(connectionEnds(model, connection));
      },
      [add, model],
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
