import {
  POLICY_ROW_LIMIT,
  PolicyColumnRole,
  PolicyItemType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { selectCanvasNodes } from './canvas.ts';
import { writeCellText } from './policy-cell-body.ts';
import { liveOfType } from './policy-item.ts';
import {
  selectPolicyTable,
  selectPolicyTableTitles,
} from './policy-selectors.ts';
import { liveRowCount } from './policy-structure.ts';
import {
  addPolicyRow,
  insertPolicyTable,
  type PolicyColumnSpec,
} from './policy-table-commands.ts';

/** 화면 설계에서 새로 만든 공통 정책이 들어가는 표(SP-6) */
export const COMMON_POLICY_TABLE_TITLE = '공통 정책';

/** "공통 정책" 표의 열: 이름 · 내용 · 적용 범위 · 예외 · 결정 이유가 행의 칸이다(SP-6 · DEC-06) */
export const COMMON_POLICY_COLUMNS: readonly PolicyColumnSpec[] = [
  { title: '정책 코드', role: PolicyColumnRole.enum.code },
  { title: '정책명', role: PolicyColumnRole.enum.name },
  { title: '내용' },
  { title: '적용 범위' },
  { title: '예외' },
  { title: '결정 이유' },
];

/** 새 "공통 정책" 표를 가장 위 표보다 이만큼 위에 둔다(표 머리 + 행 하나 + 간격 어림값, 캔버스 px) */
const COMMON_POLICY_TABLE_CLEARANCE = 280;

function spotAboveTables(doc: Y.Doc): { x: number; y: number } {
  const tables = new Set(selectPolicyTableTitles(doc).map(({ id }) => id));
  const boxes = selectCanvasNodes(doc).filter(({ id }) => tables.has(id));
  if (boxes.length === 0) {
    return { x: 0, y: 0 };
  }
  return {
    x: Math.min(...boxes.map((box) => box.x)),
    y: Math.min(...boxes.map((box) => box.y)) - COMMON_POLICY_TABLE_CLEARANCE,
  };
}

function commonTableId(doc: Y.Doc): string | undefined {
  return selectPolicyTableTitles(doc).find(
    ({ title }) => title === COMMON_POLICY_TABLE_TITLE,
  )?.id;
}

function writeName(doc: Y.Doc, tableId: string, rowId: string, name: string) {
  const column = selectPolicyTable(doc, tableId)?.columns.find(
    (each) => each.role === PolicyColumnRole.enum.name,
  );
  const row = liveOfType(doc, rowId, PolicyItemType.enum.policy_row);
  if (column && row) {
    writeCellText(row, column.id, name);
  }
}

/**
 * `정책 추가`의 새 정책(SP-6): "공통 정책" 표 끝에 정책명만 채운 행을 더한다. 표가 없으면 그 표를 가장 위 표 위에
 * 만든다. 한 트랜잭션이다. 문서 행 한도(POL-6)에 닿았으면 쓰지 않고 null
 */
export function addCommonPolicy(
  doc: Y.Doc,
  name: string,
  origin?: unknown,
): string | null {
  if (liveRowCount(doc) >= POLICY_ROW_LIMIT) {
    return null;
  }
  let rowId: string | null = null;
  doc.transact(() => {
    const tableId =
      commonTableId(doc) ??
      insertPolicyTable(
        doc,
        { title: COMMON_POLICY_TABLE_TITLE, at: spotAboveTables(doc) },
        COMMON_POLICY_COLUMNS,
      ).tableId;
    rowId = addPolicyRow(doc, tableId);
    if (rowId) {
      writeName(doc, tableId, rowId, name.trim());
    }
  }, origin);
  return rowId;
}
