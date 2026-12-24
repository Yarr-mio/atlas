import { updateErdColumn } from '@polaris/doc-model';
import { ErdItemType } from '@polaris/schema';
import type * as Y from 'yjs';
import { editMessage } from '@/editors/erd/lib/edit-message';
import type { UndoOrigin } from '@/shared/undo';

export type ColumnPatch = Parameters<typeof updateErdColumn>[2];

const DEFAULT_TYPE = 'text';

/** 컬럼 칸을 고친다. 타입을 비우면 기본 타입이 된다. 거부되면 안내 문구 */
export function editColumn(
  doc: Y.Doc,
  id: string,
  patch: ColumnPatch,
  undoOrigin: UndoOrigin,
): string | null {
  const cells =
    patch.dataType?.trim() === ''
      ? { ...patch, dataType: DEFAULT_TYPE }
      : patch;
  return editMessage(
    ErdItemType.enum.column,
    updateErdColumn(doc, id, cells, undoOrigin),
  );
}
