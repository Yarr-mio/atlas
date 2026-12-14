import {
  POLICY_ROW_LIMIT,
  PolicyColumnRole,
  PolicyItemType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { setCanvasRect } from './canvas.ts';
import {
  appendItems,
  deleteItem,
  insertItem,
  liveItem,
  updateItem,
} from './commands.ts';
import {
  childrenOf,
  liveRowCount,
  PolicyKey,
  type PolicyTableStyle,
  typeOf,
} from './policy-structure.ts';
import type { ItemFields } from './structure.ts';

/** 표 머리 · 열 하나 */
export interface PolicyColumnSpec {
  readonly title: string;
  readonly role?: PolicyColumnRole;
}

/** 새 표의 기본 열(POL-2). `#`(행 번호)와 `＋`(열 추가)는 열이 아니라 화면이다 */
export const DEFAULT_POLICY_COLUMNS: readonly PolicyColumnSpec[] = [
  { title: '정책 코드', role: PolicyColumnRole.enum.code },
  { title: '정책명', role: PolicyColumnRole.enum.name },
  { title: '세부 항목' },
  { title: '소개' },
  { title: '정책 정의' },
];

export interface AddPolicyTableInput {
  title: string;
  at: { x: number; y: number };
}

export interface AddedPolicyTable {
  tableId: string;
  /** 빈 행 하나. 문서 행 한도(POL-6)에 닿았으면 null */
  rowId: string | null;
}

/** 표와 열만 넣는다(행 없음). 트랜잭션 안에서 부른다 */
export function insertPolicyTable(
  doc: Y.Doc,
  input: AddPolicyTableInput,
  columns: readonly PolicyColumnSpec[],
): { tableId: string; columnIds: string[] } {
  const tableId = crypto.randomUUID();
  insertItem(doc, {
    id: tableId,
    fields: {
      [PolicyKey.Type]: PolicyItemType.enum.policy_table,
      [PolicyKey.Title]: input.title,
    },
  });
  setCanvasRect(doc, tableId, input.at);
  const specs = columns.map((column) => ({
    id: crypto.randomUUID(),
    fields: {
      [PolicyKey.Type]: PolicyItemType.enum.policy_column,
      [PolicyKey.Table]: tableId,
      [PolicyKey.Title]: column.title,
      ...(column.role ? { [PolicyKey.Role]: column.role } : {}),
    },
  }));
  appendItems(doc, specs);
  return { tableId, columnIds: specs.map((spec) => spec.id) };
}

/** 표를 만든다: 기본 열 · 빈 행 하나 · 위치. 실행 취소 한 번에 묶인다 */
export function addPolicyTable(
  doc: Y.Doc,
  input: AddPolicyTableInput,
  origin?: unknown,
): AddedPolicyTable {
  let added: AddedPolicyTable = { tableId: '', rowId: null };
  doc.transact(() => {
    const { tableId } = insertPolicyTable(doc, input, DEFAULT_POLICY_COLUMNS);
    added = { tableId, rowId: addPolicyRow(doc, tableId) };
  }, origin);
  return added;
}

function isTable(doc: Y.Doc, id: string): boolean {
  const item = liveItem(doc, id);
  return (
    item !== undefined && typeOf(item) === PolicyItemType.enum.policy_table
  );
}

/** 표 이름 · 글자색 · 배경색 · 머리글 테마(POL-5). 넘긴 칸만 바꾼다 */
export function updatePolicyTable(
  doc: Y.Doc,
  tableId: string,
  style: Partial<PolicyTableStyle>,
  origin?: unknown,
): boolean {
  if (!isTable(doc, tableId)) {
    return false;
  }
  const fields: ItemFields = Object.fromEntries(
    Object.entries(style).filter(([, value]) => value !== undefined),
  );
  return updateItem(doc, tableId, fields, origin);
}

/** 표와 그 열 · 행 · 병합을 함께 지운다(POL-13). 실행 취소 한 번에 되살아난다 */
export function deletePolicyTable(
  doc: Y.Doc,
  tableId: string,
  origin?: unknown,
): boolean {
  if (!isTable(doc, tableId)) {
    return false;
  }
  doc.transact(() => {
    for (const { id } of childrenOf(doc, tableId)) {
      deleteItem(doc, id);
    }
    deleteItem(doc, tableId);
  }, origin);
  return true;
}

/** 표 끝에 빈 행을 더한다. 정책 코드는 채우지 않는다. 문서 행 한도(POL-6)에 닿았으면 null */
export function addPolicyRow(
  doc: Y.Doc,
  tableId: string,
  origin?: unknown,
): string | null {
  if (!isTable(doc, tableId) || liveRowCount(doc) >= POLICY_ROW_LIMIT) {
    return null;
  }
  const id = crypto.randomUUID();
  insertItem(
    doc,
    {
      id,
      fields: {
        [PolicyKey.Type]: PolicyItemType.enum.policy_row,
        [PolicyKey.Table]: tableId,
      },
    },
    origin,
  );
  return id;
}
