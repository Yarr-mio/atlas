import { addErdColumn } from '@polaris/doc-model';
import type * as Y from 'yjs';
import { NEW_COLUMN_NAME } from '@/editors/erd/lib/erd-config';
import type { ErdCard } from '@/editors/erd/lib/erd-model';
import { newName } from '@/editors/erd/lib/new-name';
import type { UndoOrigin } from '@/shared/undo';

/** 테이블 맨 아래에 새 컬럼을 더한다. 만든 컬럼 id, 테이블이 이미 지워졌으면 null */
export function addColumn(
  doc: Y.Doc,
  card: ErdCard,
  undoOrigin: UndoOrigin,
): string | null {
  const taken = card.columns.map(({ name }) => name);
  const name = newName(NEW_COLUMN_NAME, taken);
  const added = addErdColumn(doc, { parent: card.id, name }, {}, undoOrigin);
  return added.ok ? added.id : null;
}
