import * as Y from 'yjs';
import { selectPolicyTable } from './policy-selectors.ts';
import type { PolicyTableView } from './policy-structure.ts';
import { addPolicyRow, addPolicyTable } from './policy-table-commands.ts';
import { ensureSchemaVersion } from './structure.ts';

/** 정책 단위 테스트 공용: 표 하나 + 행 n개 */
export function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

export function table(doc: Y.Doc, id: string): PolicyTableView {
  const view = selectPolicyTable(doc, id);
  if (!view) {
    throw new Error(`표 ${id}가 없다`);
  }
  return view;
}

const DEFAULT_ROWS = 3;

export function setup(rows = DEFAULT_ROWS) {
  const doc = newDoc();
  const { tableId, rowId } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 10, y: 20 },
  });
  const rowIds = [rowId!];
  for (let i = 1; i < rows; i += 1) {
    rowIds.push(addPolicyRow(doc, tableId)!);
  }
  const columnIds = table(doc, tableId).columns.map((column) => column.id);
  return { doc, tableId, rowIds, columnIds };
}
