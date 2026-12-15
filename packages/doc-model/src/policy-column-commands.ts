import { PolicyItemType } from '@polaris/schema';
import type * as Y from 'yjs';
import { deleteItem, insertItem } from './commands.ts';
import { liveOfType, setSize } from './policy-item.ts';
import { moveWithinTable } from './policy-order.ts';
import { deleteMergesTouching } from './policy-row-commands.ts';
import { childrenOf, PolicyKey } from './policy-structure.ts';

/** 표 끝에 열을 더한다(POL-25). 표가 없으면 null */
export function addPolicyColumn(
  doc: Y.Doc,
  tableId: string,
  title: string,
  origin?: unknown,
): string | null {
  if (!liveOfType(doc, tableId, PolicyItemType.enum.policy_table)) {
    return null;
  }
  const id = crypto.randomUUID();
  insertItem(
    doc,
    {
      id,
      fields: {
        [PolicyKey.Type]: PolicyItemType.enum.policy_column,
        [PolicyKey.Table]: tableId,
        [PolicyKey.Title]: title,
      },
    },
    origin,
  );
  return id;
}

/** 열 이름 변경(POL-25) */
export function renamePolicyColumn(
  doc: Y.Doc,
  columnId: string,
  title: string,
  origin?: unknown,
): boolean {
  const item = liveOfType(doc, columnId, PolicyItemType.enum.policy_column);
  if (!item) {
    return false;
  }
  // 리뷰(2026-12-17): 동작 바뀜. 이름을 고치지 않고 칸을 떠나도 같은 값을 써 빈 되돌리기 단계 · 업데이트가 생겼다. 같은 이름이면 쓰지 않는다(표 설정처럼)
  if (item.get(PolicyKey.Title) !== title) {
    doc.transact(() => item.set(PolicyKey.Title, title), origin);
  }
  return true;
}

/**
 * 열을 지운다(POL-23). 표에 열이 하나도 남지 않게 되면 지우지 않고 false.
 * 셀 값은 행에 남아 실행 취소로 열이 돌아오면 다시 보인다
 */
export function deletePolicyColumns(
  doc: Y.Doc,
  tableId: string,
  columnIds: readonly string[],
  origin?: unknown,
): boolean {
  const columns = childrenOf(doc, tableId, PolicyItemType.enum.policy_column);
  const deleted = new Set(
    columns.filter(({ id }) => columnIds.includes(id)).map(({ id }) => id),
  );
  if (deleted.size === 0 || deleted.size >= columns.length) {
    return false;
  }
  doc.transact(() => {
    deleteMergesTouching(doc, tableId, deleted, [
      PolicyKey.ColumnFrom,
      PolicyKey.ColumnTo,
    ]);
    for (const id of deleted) {
      deleteItem(doc, id);
    }
  }, origin);
  return true;
}

/** 열을 표 안 index 자리로 옮긴다(POL-24) */
export function movePolicyColumn(
  doc: Y.Doc,
  columnId: string,
  index: number,
  origin?: unknown,
): boolean {
  return moveWithinTable(
    doc,
    { id: columnId, type: PolicyItemType.enum.policy_column, index },
    origin,
  );
}

/** 열 너비(POL-26, px) */
export function setPolicyColumnWidth(
  doc: Y.Doc,
  columnId: string,
  width: number,
  origin?: unknown,
): boolean {
  return setSize(
    doc,
    {
      id: columnId,
      type: PolicyItemType.enum.policy_column,
      key: PolicyKey.ColumnWidth,
    },
    width,
    origin,
  );
}
