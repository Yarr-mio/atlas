import { PolicyItemType, type PrdNode } from '@polaris/schema';
import * as Y from 'yjs';
import { fragmentOfBlocks } from './block-xml.ts';
import { blocksText, textBlocks } from './block-text.ts';
import { legacyCellBlocks } from './policy-cell-legacy.ts';
import { liveOfType } from './policy-item.ts';
import { cellKey, formatKey } from './policy-structure.ts';
import { prdBodyJson } from './prd.ts';
import { type ItemMap, storedItem } from './structure.ts';

/** 셀 하나 = 행 id + 열 id */
export interface PolicyCellRef {
  readonly rowId: string;
  readonly columnId: string;
}

function legacyFormat(row: ItemMap, columnId: string): string | undefined {
  const format = row.get(formatKey(columnId));
  return typeof format === 'string' ? format : undefined;
}

/** 셀 블록 본문. 예전 셀(글자 + `format:`)은 그 서식대로 읽는다. 빈 셀이면 빈 배열 */
export function cellBlocksOf(row: ItemMap, columnId: string): PrdNode[] {
  const value = storedItem(row).get(cellKey(columnId));
  if (value instanceof Y.XmlFragment) {
    return prdBodyJson(value);
  }
  return typeof value === 'string' && value !== ''
    ? legacyCellBlocks(value, legacyFormat(row, columnId))
    : [];
}

/** 셀 평문(블록을 줄바꿈으로 이음). 예전 셀은 글자 그대로 */
export function cellTextOf(row: ItemMap, columnId: string): string {
  const value = storedItem(row).get(cellKey(columnId));
  if (value instanceof Y.XmlFragment) {
    return blocksText(prdBodyJson(value));
  }
  return typeof value === 'string' ? value : '';
}

/** 셀 값을 지운다(예전 서식 칸까지). 지울 것이 없으면 쓰지 않는다 */
export function clearCellOf(row: ItemMap, columnId: string): void {
  for (const key of [cellKey(columnId), formatKey(columnId)]) {
    if (row.has(key)) {
      row.delete(key);
    }
  }
}

/** 셀 값을 평문으로 쓴다: 줄마다 문단(CSV 가져오기 · 덮어쓰기). 빈 글이면 지운다 */
export function writeCellText(
  row: ItemMap,
  columnId: string,
  text: string,
): void {
  clearCellOf(row, columnId);
  if (text !== '') {
    storedItem(row).set(cellKey(columnId), fragmentOfBlocks(textBlocks(text)));
  }
}

const liveRow = (doc: Y.Doc, rowId: string) =>
  liveOfType(doc, rowId, PolicyItemType.enum.policy_row);

/** 편집기(y-prosemirror)가 붙을 셀 본문. 아직 블록이 아니면(빈 셀 · 예전 셀) undefined */
export function policyCellBody(
  doc: Y.Doc,
  { rowId, columnId }: PolicyCellRef,
): Y.XmlFragment | undefined {
  const row = liveRow(doc, rowId);
  const value = row && storedItem(row).get(cellKey(columnId));
  return value instanceof Y.XmlFragment ? value : undefined;
}

/**
 * 셀 편집을 시작할 때 셀을 블록 본문으로 바꾼다(POL-21). 빈 셀은 빈 문단 하나,
 * 예전 셀은 그 서식대로 읽은 블록이다. 내용이 바뀌지 않는 변환이라 실행 취소 대상이 아니다(origin 없음).
 * 이미 블록이면 그대로 돌려준다. 없는 행이면 undefined
 */
export function ensurePolicyCellBody(
  doc: Y.Doc,
  ref: PolicyCellRef,
): Y.XmlFragment | undefined {
  const row = liveRow(doc, ref.rowId);
  if (!row) {
    return undefined;
  }
  const current = policyCellBody(doc, ref);
  if (current) {
    return current;
  }
  const blocks = cellBlocksOf(row, ref.columnId);
  const body = fragmentOfBlocks(blocks.length > 0 ? blocks : textBlocks(''));
  doc.transact(() => {
    clearCellOf(row, ref.columnId);
    storedItem(row).set(cellKey(ref.columnId), body);
  });
  return body;
}
