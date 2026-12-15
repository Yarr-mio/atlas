import {
  addIaLink,
  canLinkIa,
  deleteIaLink,
  type IaLinkView,
} from '@polaris/doc-model';
import { IaLinkDirection } from '@polaris/schema';
import { useCallback, useMemo } from 'react';
import type * as Y from 'yjs';
import type {
  CanvasConnection,
  CanvasEdgeView,
  CanvasProps,
} from '@/editors/canvas';
import { IA_HANDLES } from '@/editors/ia/lib/ia-config';
import type { UndoOrigin } from '@/shared/undo';

export interface IaCanvasInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  links: readonly IaLinkView[];
  onCreated: (id: string) => void;
  onDeleted: () => void;
}

const toEdge = (link: IaLinkView): CanvasEdgeView => ({
  id: link.id,
  source: link.from,
  sourceHandle: IA_HANDLES,
  target: link.to,
  targetHandle: IA_HANDLES,
  label: link.title,
  bothWays: link.direction === IaLinkDirection.enum.two_way,
});

const endsOf = (connection: CanvasConnection) => ({
  from: connection.source,
  to: connection.target,
});

/** 이동 연결을 캔버스 화살표로(IA-8 · IA+4). 연결점 끌기로도 잇고 Delete로 지운다 */
export function useIaCanvas({
  doc,
  undoOrigin,
  links,
  onCreated,
  onDeleted,
}: IaCanvasInput): Pick<
  CanvasProps,
  'edges' | 'onConnect' | 'isValidConnection' | 'onDeleteEdge'
> {
  const edges = useMemo(() => links.map(toEdge), [links]);
  const isValidConnection = useCallback(
    (connection: CanvasConnection) => canLinkIa(doc, endsOf(connection)),
    [doc],
  );
  const onConnect = useCallback(
    (connection: CanvasConnection) => {
      const id = addIaLink(doc, endsOf(connection), undoOrigin);
      if (id) {
        onCreated(id);
      }
    },
    [doc, undoOrigin, onCreated],
  );
  const onDeleteEdge = useCallback(
    (id: string) => {
      if (deleteIaLink(doc, id, undoOrigin)) {
        onDeleted();
      }
    },
    [doc, undoOrigin, onDeleted],
  );
  return { edges, isValidConnection, onConnect, onDeleteEdge };
}
