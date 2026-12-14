import { PolicyItemType } from '@polaris/schema';
import type * as Y from 'yjs';
import { deleteItem } from './commands.ts';
import { liveOfType, setSize } from './policy-item.ts';
import { moveWithinTable } from './policy-order.ts';
import { childrenOf, PolicyKey } from './policy-structure.ts';

/** 끝이 지워진 행 · 열을 가리키는 병합도 지운다. 같은 트랜잭션이라 실행 취소로 함께 돌아온다 */
export function deleteMergesTouching(
  doc: Y.Doc,
  tableId: string,
  ids: ReadonlySet<string>,
  keys: readonly string[],
): void {
  for (const { id, item } of childrenOf(
    doc,
    tableId,
    PolicyItemType.enum.policy_merge,
  )) {
    if (keys.some((key) => ids.has(String(item.get(key))))) {
      deleteItem(doc, id);
    }
  }
}

/**
 * 행을 지운다(POL-13 · 23). 연결 확인 창(PE-11)은 W08-03에서 켠다. 지운 행 수를 돌려준다
 */
export function deletePolicyRows(
  doc: Y.Doc,
  rowIds: readonly string[],
  origin?: unknown,
): number {
  const rows = rowIds.flatMap((id) => {
    const item = liveOfType(doc, id, PolicyItemType.enum.policy_row);
    return item ? [{ id, table: String(item.get(PolicyKey.Table)) }] : [];
  });
  if (rows.length === 0) {
    return 0;
  }
  const deleted = new Set(rows.map((row) => row.id));
  doc.transact(() => {
    for (const table of new Set(rows.map((row) => row.table))) {
      deleteMergesTouching(doc, table, deleted, [
        PolicyKey.RowFrom,
        PolicyKey.RowTo,
      ]);
    }
    for (const row of rows) {
      deleteItem(doc, row.id);
    }
  }, origin);
  return rows.length;
}

/** 행을 표 안 index 자리로 옮긴다(POL-24) */
export function movePolicyRow(
  doc: Y.Doc,
  rowId: string,
  index: number,
  origin?: unknown,
): boolean {
  return moveWithinTable(
    doc,
    { id: rowId, type: PolicyItemType.enum.policy_row, index },
    origin,
  );
}

/** 행 높이(POL-26, px) */
export function setPolicyRowHeight(
  doc: Y.Doc,
  rowId: string,
  height: number,
  origin?: unknown,
): boolean {
  return setSize(
    doc,
    {
      id: rowId,
      type: PolicyItemType.enum.policy_row,
      key: PolicyKey.RowHeight,
    },
    height,
    origin,
  );
}
