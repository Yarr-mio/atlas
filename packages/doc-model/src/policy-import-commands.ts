import { POLICY_ROW_LIMIT, PolicyItemType } from '@polaris/schema';
import type * as Y from 'yjs';
import { appendItems } from './commands.ts';
import { addPolicyColumn } from './policy-column-commands.ts';
import { cellTextOf, writeCellText } from './policy-cell-body.ts';
import {
  classifyPolicyImport,
  extraColumnTitles,
  importWidth,
  newTableColumns,
  PolicyImportKind,
  type PolicyImportSource,
} from './policy-import-plan.ts';
import { liveOfType } from './policy-item.ts';
import { selectPolicyTable } from './policy-selectors.ts';
import {
  liveRowCount,
  PolicyKey,
  type PolicyTableView,
} from './policy-structure.ts';
import {
  type AddPolicyTableInput,
  insertPolicyTable,
} from './policy-table-commands.ts';

/** 가져올 표: 기존 표 id, 또는 새 표 이름 · 자리 */
export type PolicyImportTarget =
  { readonly tableId: string } | { readonly newTable: AddPolicyTableInput };

export interface PolicyImportInput {
  readonly target: PolicyImportTarget;
  readonly source: PolicyImportSource;
  /** 덮어쓸 코드 겹침 행(source.rows 인덱스). 나머지 겹침은 건너뛴다(POL-10 기본) */
  readonly overwrite: ReadonlySet<number>;
}

export interface PolicyImportResult {
  readonly tableId: string;
  readonly addedRowIds: readonly string[];
  /** 덮어쓴 행. 행마다 새 덮어쓰기 표시가 붙어 연결된 FR · 화면에 "바뀜"이 뜬다(DEC-07 · TR-7 ②) */
  readonly overwrittenRowIds: readonly string[];
}

type Resolved =
  | { readonly table: PolicyTableView }
  | { readonly create: AddPolicyTableInput };

function resolveTarget(
  doc: Y.Doc,
  target: PolicyImportTarget,
): Resolved | null {
  if ('newTable' in target) {
    return { create: target.newTable };
  }
  const table = selectPolicyTable(doc, target.tableId);
  return table ? { table } : null;
}

/** 기존 표면 넘치는 CSV 열을 뒤에 더하고, 새 표면 표 · 열을 만든다. CSV 열 순서의 열 id */
function columnsFor(
  doc: Y.Doc,
  resolved: Resolved,
  source: PolicyImportSource,
): { tableId: string; columnIds: string[] } {
  if ('create' in resolved) {
    return insertPolicyTable(doc, resolved.create, newTableColumns(source));
  }
  const { table } = resolved;
  const added = extraColumnTitles(table.columns, source).flatMap(
    (title) => addPolicyColumn(doc, table.id, title) ?? [],
  );
  return {
    tableId: table.id,
    columnIds: [...table.columns.map((column) => column.id), ...added],
  };
}

/** CSV 열에 든 칸을 CSV 값으로 쓴다: 줄마다 문단, 빈 값이면 지운다. 같은 글이면 그대로 둔다 */
function writeRowCells(
  doc: Y.Doc,
  rowId: string,
  columnIds: readonly string[],
  values: readonly string[],
): void {
  const row = liveOfType(doc, rowId, PolicyItemType.enum.policy_row);
  if (!row) {
    return;
  }
  columnIds.forEach((columnId, index) => {
    const value = values[index]?.trim() ?? '';
    if (cellTextOf(row, columnId) !== value) {
      writeCellText(row, columnId, value);
    }
  });
}

/** 덮어쓴 행에 새 표시를 단다. 같은 글로 덮어써도 연결된 FR · 화면에 "바뀜"이 뜬다(TR-7 ②) */
function markOverwritten(doc: Y.Doc, rowId: string): void {
  liveOfType(doc, rowId, PolicyItemType.enum.policy_row)?.set(
    PolicyKey.OverwriteMark,
    crypto.randomUUID(),
  );
}

/**
 * CSV를 표에 가져온다(POL-10). 새 행은 표 끝에 더하고, 코드 겹침 행은 overwrite에 든 것만 덮어쓴다.
 * 잘못된 행은 건너뛴다. 실행 취소 한 번에 묶인다. 표가 없거나 행 한도(POL-6)를 넘으면 쓰지 않고 null
 */
export function importPolicyCsv(
  doc: Y.Doc,
  input: PolicyImportInput,
  origin?: unknown,
): PolicyImportResult | null {
  const resolved = resolveTarget(doc, input.target);
  if (!resolved) {
    return null;
  }
  const statuses = classifyPolicyImport(
    'table' in resolved ? resolved.table : undefined,
    input.source,
  );
  const newCount = statuses.filter(
    (status) => status.kind === PolicyImportKind.New,
  ).length;
  if (liveRowCount(doc) + newCount > POLICY_ROW_LIMIT) {
    return null;
  }
  const width = importWidth(input.source);
  let result: PolicyImportResult | null = null;
  doc.transact(() => {
    const { tableId, columnIds } = columnsFor(doc, resolved, input.source);
    const added: { id: string; values: readonly string[] }[] = [];
    const overwritten: string[] = [];
    statuses.forEach((status, index) => {
      const values = input.source.rows[index] ?? [];
      if (status.kind === PolicyImportKind.New) {
        added.push({ id: crypto.randomUUID(), values });
      } else if (
        status.kind === PolicyImportKind.Conflict &&
        input.overwrite.has(index)
      ) {
        writeRowCells(doc, status.rowId, columnIds.slice(0, width), values);
        markOverwritten(doc, status.rowId);
        overwritten.push(status.rowId);
      }
    });
    appendItems(
      doc,
      added.map(({ id }) => ({
        id,
        fields: {
          [PolicyKey.Type]: PolicyItemType.enum.policy_row,
          [PolicyKey.Table]: tableId,
        },
      })),
    );
    for (const row of added) {
      writeRowCells(doc, row.id, columnIds, row.values);
    }
    result = {
      tableId,
      addedRowIds: added.map((row) => row.id),
      overwrittenRowIds: overwritten,
    };
  }, origin);
  return result;
}
