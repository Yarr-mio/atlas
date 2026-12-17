import {
  PolicyColumnRole,
  PolicyItemType,
  PolicyUseSeen,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { liveOfType } from './policy-item.ts';
import {
  selectPolicyTable,
  selectPolicyTableTitles,
} from './policy-selectors.ts';
import {
  PolicyKey,
  type PolicyRowView,
  type PolicyTableView,
} from './policy-structure.ts';
import { canonicalJson } from './projection.ts';
import { textAt } from './structure.ts';

/** 정책 행 하나의 지금 모습: 이름 · 코드 · 표 이름과 열마다 평문 칸 */
export interface PolicyRowState {
  readonly rowId: string;
  readonly tableTitle: string;
  readonly code: string;
  readonly name: string;
  /** 지금 열 순서의 (열 id, 열 이름) */
  readonly columns: readonly { readonly id: string; readonly title: string }[];
  /** 열 id → 평문. 빈 칸은 없다 */
  readonly cells: Readonly<Record<string, string>>;
}

/** 열 하나의 변경 전후(SP-9) */
export interface PolicyRowChange {
  readonly columnId: string;
  /** 지운 열이면 null */
  readonly title: string | null;
  readonly before: string;
  readonly after: string;
}

function roleText(
  table: PolicyTableView,
  row: PolicyRowView,
  role: PolicyColumnRole,
): string {
  const column = table.columns.find((each) => each.role === role);
  return column ? (row.cells[column.id] ?? '') : '';
}

function liveCells(
  table: PolicyTableView,
  row: PolicyRowView,
): Record<string, string> {
  return Object.fromEntries(
    table.columns.flatMap((column) => {
      const text = row.cells[column.id];
      return text === undefined ? [] : [[column.id, text]];
    }),
  );
}

function rowState(table: PolicyTableView, row: PolicyRowView): PolicyRowState {
  return {
    rowId: row.id,
    tableTitle: table.title,
    code: roleText(table, row, PolicyColumnRole.enum.code),
    name: roleText(table, row, PolicyColumnRole.enum.name),
    columns: table.columns.map(({ id, title }) => ({ id, title })),
    cells: liveCells(table, row),
  };
}

/** 살아 있는 정책 행의 지금 모습. 행이나 표가 없거나 지워졌으면 null */
export function policyRowState(
  doc: Y.Doc,
  rowId: string,
): PolicyRowState | null {
  const item = liveOfType(doc, rowId, PolicyItemType.enum.policy_row);
  if (!item) {
    return null;
  }
  const table = selectPolicyTable(doc, textAt(item, PolicyKey.Table));
  const row = table?.rows.find((each) => each.id === rowId);
  return table && row ? rowState(table, row) : null;
}

/** `기존 정책 연결`에서 고를 행: 표 순서 · 행 순서대로 */
export function selectPolicyRows(doc: Y.Doc): PolicyRowState[] {
  return selectPolicyTableTitles(doc).flatMap(({ id }) => {
    const table = selectPolicyTable(doc, id);
    return table ? table.rows.map((row) => rowState(table, row)) : [];
  });
}

/** 확인값으로 저장할 행 내용(열 id → 평문의 정규화 JSON). 열 이름 · 서식 · 행 높이는 들지 않는다 */
export function policyRowSeen(state: PolicyRowState): string {
  return canonicalJson(state.cells);
}

function seenCells(seen: string): Record<string, string> {
  try {
    const parsed = PolicyUseSeen.safeParse(JSON.parse(seen));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/** 확인한 때와 지금 다른 열(SP-9 변경 전후). 지금 열 순서, 지운 열은 뒤에 */
export function policyRowChanges(
  seen: string,
  state: PolicyRowState,
): PolicyRowChange[] {
  if (policyRowSeen(state) === seen) {
    return [];
  }
  const before = seenCells(seen);
  const titles = new Map(state.columns.map(({ id, title }) => [id, title]));
  const ids = [
    ...state.columns.map(({ id }) => id),
    ...Object.keys(before).filter((id) => !titles.has(id)),
  ];
  return ids.flatMap((columnId) => {
    const was = before[columnId] ?? '';
    const now = state.cells[columnId] ?? '';
    return was === now
      ? []
      : [
          {
            columnId,
            title: titles.get(columnId) ?? null,
            before: was,
            after: now,
          },
        ];
  });
}
