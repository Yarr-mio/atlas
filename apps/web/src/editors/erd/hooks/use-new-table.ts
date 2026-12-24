import { addErdTable } from '@polaris/doc-model';
import { useCallback, useRef } from 'react';
import type * as Y from 'yjs';
import {
  type CanvasPoint,
  type CanvasView,
  useNodePlacement,
} from '@/editors/canvas';
import {
  EditField,
  type EditTarget,
} from '@/editors/erd/hooks/erd-editor-context';
import {
  estimateTableSize,
  NEW_TABLE_NAME,
} from '@/editors/erd/lib/erd-config';
import type { ErdModel } from '@/editors/erd/lib/erd-model';
import { newName } from '@/editors/erd/lib/new-name';
import type { UndoOrigin } from '@/shared/undo';

const NEW_TABLE_SIZE = estimateTableSize(0);

export interface NewTableInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  model: ErdModel;
  select: (id: string) => void;
  edit: (target: EditTarget) => void;
}

/** `+ 테이블 추가`는 보이는 빈자리에, 빈 곳 더블클릭은 그 자리에 테이블을 만들고 이름을 바로 고치게 한다 */
export function useNewTable({
  doc,
  undoOrigin,
  model,
  select,
  edit,
}: NewTableInput) {
  const viewRef = useRef<CanvasView>(null);
  const placement = useNodePlacement(viewRef);
  const { cards } = model;
  const create = useCallback(
    (spot: CanvasPoint) => {
      const names = [...cards.values()].map(({ name }) => name);
      const added = addErdTable(
        doc,
        { name: newName(NEW_TABLE_NAME, names) },
        spot,
        undoOrigin,
      );
      if (added.ok) {
        select(added.id);
        edit({ id: added.id, field: EditField.Name });
        placement.reveal({ ...spot, ...NEW_TABLE_SIZE });
      }
    },
    [doc, undoOrigin, cards, placement, select, edit],
  );
  const addTable = useCallback(
    () => create(placement.spotFor(NEW_TABLE_SIZE)),
    [create, placement],
  );
  /** client는 화면 좌표(더블클릭한 곳) */
  const addTableAt = useCallback(
    (client: CanvasPoint) => {
      const view = viewRef.current;
      if (view) {
        create(view.toCanvasPoint(client));
      }
    },
    [create],
  );
  return { viewRef, addTable, addTableAt };
}
