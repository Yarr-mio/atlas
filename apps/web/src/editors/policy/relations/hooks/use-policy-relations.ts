import {
  addPolicyRelation,
  canRelatePolicy,
  deletePolicyRelation,
  renamePolicyRelation,
  selectPolicyRelations,
  setPolicyRelationEnds,
  setPolicyRelationShape,
} from '@polaris/doc-model';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import type {
  CanvasConnection,
  CanvasEdgePatch,
  CanvasProps,
} from '@/editors/canvas';
import {
  reconnectedEnds,
  relationEdge,
  relationPairOf,
} from '@/editors/policy/relations/lib/relation-connection';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface PolicyRelationsInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 새 관계선을 만들었다(이름을 붙이게 고른다) */
  onCreated: (id: string) => void;
  /** 관계선을 지웠다 */
  onDeleted: (id: string) => void;
}

type RelationCanvasProps = Pick<
  CanvasProps,
  | 'edges'
  | 'onConnect'
  | 'isValidConnection'
  | 'onEdgeChange'
  | 'onReconnect'
  | 'onDeleteEdge'
>;

function changeShape(
  doc: Y.Doc,
  id: string,
  patch: CanvasEdgePatch,
  origin: UndoOrigin,
) {
  if (patch.label !== undefined) {
    renamePolicyRelation(doc, id, patch.label, origin);
  }
  if (patch.bend || patch.labelAt !== undefined) {
    setPolicyRelationShape(
      doc,
      id,
      {
        ...(patch.bend ? { bend: patch.bend } : {}),
        ...(patch.labelAt === undefined ? {} : { labelAt: patch.labelAt }),
      },
      origin,
    );
  }
}

/** 관계선(POL-7 · 8 · 15)을 캔버스 선 · 잇기 · 선 조작 처리기로 */
export function usePolicyRelations({
  doc,
  undoOrigin,
  onCreated,
  onDeleted,
}: PolicyRelationsInput): RelationCanvasProps {
  const relations = useDocSelector(doc, selectPolicyRelations);
  const edges = useMemo(() => relations.map(relationEdge), [relations]);
  const isValidConnection = useCallback(
    (connection: CanvasConnection) => {
      const pair = relationPairOf(connection);
      return pair !== null && canRelatePolicy(doc, pair);
    },
    [doc],
  );
  const onConnect = useCallback(
    (connection: CanvasConnection) => {
      const pair = relationPairOf(connection);
      const id = pair && addPolicyRelation(doc, pair, undoOrigin);
      if (id) {
        onCreated(id);
      }
    },
    [doc, undoOrigin, onCreated],
  );
  const onReconnect = useCallback(
    (id: string, connection: CanvasConnection) => {
      const relation = relations.find((item) => item.id === id);
      const pair = relationPairOf(connection);
      const ends = relation && pair && reconnectedEnds(relation, pair);
      if (ends) {
        setPolicyRelationEnds(doc, id, ends, undoOrigin);
      }
    },
    [doc, undoOrigin, relations],
  );
  const onEdgeChange = useCallback(
    (id: string, patch: CanvasEdgePatch) =>
      changeShape(doc, id, patch, undoOrigin),
    [doc, undoOrigin],
  );
  const onDeleteEdge = useCallback(
    (id: string) => {
      if (deletePolicyRelation(doc, id, undoOrigin)) {
        onDeleted(id);
      }
    },
    [doc, undoOrigin, onDeleted],
  );
  return {
    edges,
    isValidConnection,
    onConnect,
    onReconnect,
    onEdgeChange,
    onDeleteEdge,
  };
}
