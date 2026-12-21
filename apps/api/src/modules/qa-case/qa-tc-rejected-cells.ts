import {
  QA_TC_CELL_PREFIX,
  QaTcHistoryTarget,
  QaTcItemType,
  snapshotQaTc,
  type QaTcHistoryEntry,
} from '@polaris/doc-model';
import type * as Y from 'yjs';

/** 새로 추가된 행의 셀 값은 추가 항목 요약에만 들어가므로 셀 항목으로 분리 */
export function withAddedCells(
  before: Y.Doc,
  after: Y.Doc,
  items: QaTcHistoryEntry[],
): QaTcHistoryEntry[] {
  const previous = snapshotQaTc(before);
  const result = [...items];
  for (const [id, snapshot] of snapshotQaTc(after)) {
    if (previous.has(id) || snapshot.type !== QaTcItemType.row) {
      continue;
    }
    for (const [field, value] of Object.entries(snapshot.fields)) {
      if (field.startsWith(QA_TC_CELL_PREFIX) && value) {
        result.push({
          sheetId: snapshot.sheetId,
          rowId: id,
          columnId: field.slice(QA_TC_CELL_PREFIX.length),
          target: QaTcHistoryTarget.cell,
          field: 'value',
          changeType: 'edit',
          beforeValue: null,
          afterValue: value,
        });
      }
    }
  }
  return result;
}
