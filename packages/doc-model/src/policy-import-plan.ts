import { PolicyColumnRole } from '@polaris/schema';
import {
  cellKey,
  type PolicyColumnView,
  type PolicyTableView,
} from './policy-structure.ts';
import {
  DEFAULT_POLICY_COLUMNS,
  type PolicyColumnSpec,
} from './policy-table-commands.ts';

/** 파싱한 CSV(POL-10). CSV 열 i는 표의 i번째 열로 간다 */
export interface PolicyImportSource {
  /** `첫 줄을 열 이름으로 사용`이면 첫 줄, 아니면 빈 배열 */
  readonly header: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/** CSV 한 행의 판정 종류: 새 행 / 코드 겹침 / 잘못된 행 */
export const PolicyImportKind = {
  New: 'new',
  Conflict: 'conflict',
  Invalid: 'invalid',
} as const;

/** 잘못된 행: 빈 행 · 정책 코드 없음 · 파일 안에서 코드 중복 · 열 이름보다 칸이 많음 */
export const PolicyImportInvalidReason = {
  Empty: 'empty',
  NoCode: 'no_code',
  Duplicate: 'duplicate',
  TooWide: 'too_wide',
} as const;
export type PolicyImportInvalid =
  (typeof PolicyImportInvalidReason)[keyof typeof PolicyImportInvalidReason];

/** CSV 한 행의 판정: 새 행 / 코드 겹침(겹친 기존 행) / 잘못된 행 */
export type PolicyImportStatus =
  | { readonly kind: typeof PolicyImportKind.New }
  | { readonly kind: typeof PolicyImportKind.Conflict; readonly rowId: string }
  | {
      readonly kind: typeof PolicyImportKind.Invalid;
      readonly reason: PolicyImportInvalid;
    };

const NEW_ROW: PolicyImportStatus = { kind: PolicyImportKind.New };
const invalid = (reason: PolicyImportInvalid): PolicyImportStatus => ({
  kind: PolicyImportKind.Invalid,
  reason,
});

/** CSV 열 수: 열 이름이 있으면 그 수, 없으면 가장 긴 행 */
export function importWidth(source: PolicyImportSource): number {
  if (source.header.length > 0) {
    return source.header.length;
  }
  return source.rows.reduce((width, row) => Math.max(width, row.length), 0);
}

/** 열 이름이 없는 CSV 열의 이름 */
const fallbackTitle = (index: number): string => `열 ${index + 1}`;
const headerTitle = (header: readonly string[], index: number) =>
  header[index]?.trim() || undefined;

/** 새 표의 열: 기본 열(POL-2) 자리에 CSV 열 이름을 쓰고, 넘치는 CSV 열은 뒤에 더한다 */
export function newTableColumns(
  source: PolicyImportSource,
): PolicyColumnSpec[] {
  const count = Math.max(DEFAULT_POLICY_COLUMNS.length, importWidth(source));
  return Array.from({ length: count }, (_, index) => {
    const base = DEFAULT_POLICY_COLUMNS[index];
    return {
      title:
        headerTitle(source.header, index) ??
        base?.title ??
        fallbackTitle(index),
      ...(base?.role ? { role: base.role } : {}),
    };
  });
}

/** 기존 표 뒤에 더할 열: 표보다 넓은 CSV 열 */
export function extraColumnTitles(
  columns: readonly PolicyColumnView[],
  source: PolicyImportSource,
): string[] {
  const width = importWidth(source);
  return Array.from(
    { length: Math.max(0, width - columns.length) },
    (_, offset) => {
      const index = columns.length + offset;
      return headerTitle(source.header, index) ?? fallbackTitle(index);
    },
  );
}

function codeIndexOf(table: PolicyTableView | undefined): number {
  const columns = table?.columns ?? DEFAULT_POLICY_COLUMNS;
  return columns.findIndex(
    (column) => column.role === PolicyColumnRole.enum.code,
  );
}

/** 표의 정책 코드 → 그 코드를 가진 첫 행 */
function existingCodes(
  table: PolicyTableView | undefined,
): Map<string, string> {
  const codes = new Map<string, string>();
  const column = table?.columns.find(
    (each) => each.role === PolicyColumnRole.enum.code,
  );
  if (!table || !column) {
    return codes;
  }
  for (const row of table.rows) {
    const code = row.cells[column.id]?.trim();
    if (code && !codes.has(code)) {
      codes.set(code, row.id);
    }
  }
  return codes;
}

/**
 * 행마다 새 행 / 코드 겹침 / 잘못된 행을 가른다(POL-10). 겹침은 가져올 표 안의 정책 코드로 본다.
 * table이 없으면 새 표(기본 열, 첫 열이 정책 코드)
 */
export function classifyPolicyImport(
  table: PolicyTableView | undefined,
  source: PolicyImportSource,
): PolicyImportStatus[] {
  const width = importWidth(source);
  const codeIndex = codeIndexOf(table);
  const existing = existingCodes(table);
  const seen = new Set<string>();
  return source.rows.map((row): PolicyImportStatus => {
    if (row.every((value) => value.trim() === '')) {
      return invalid(PolicyImportInvalidReason.Empty);
    }
    if (row.length > width) {
      return invalid(PolicyImportInvalidReason.TooWide);
    }
    if (codeIndex < 0) {
      return NEW_ROW;
    }
    const code = row[codeIndex]?.trim() ?? '';
    if (code === '') {
      return invalid(PolicyImportInvalidReason.NoCode);
    }
    if (seen.has(code)) {
      return invalid(PolicyImportInvalidReason.Duplicate);
    }
    seen.add(code);
    const rowId = existing.get(code);
    return rowId ? { kind: PolicyImportKind.Conflict, rowId } : NEW_ROW;
  });
}

/** 행 하나의 셀 칸: CSV 열 i → 열 id. 빈 값은 넣지 않는다 */
export function cellFields(
  columnIds: readonly string[],
  row: readonly string[],
): Record<string, string> {
  const fields: Record<string, string> = {};
  columnIds.forEach((columnId, index) => {
    const value = row[index]?.trim() ?? '';
    if (value !== '') {
      fields[cellKey(columnId)] = value;
    }
  });
  return fields;
}

/** CSV 열 순서로 들어갈 표 열 이름(미리보기 머리글). table이 없으면 새 표 */
export function importColumnTitles(
  table: PolicyTableView | undefined,
  source: PolicyImportSource,
): string[] {
  const titles = table
    ? [
        ...table.columns.map((column) => column.title),
        ...extraColumnTitles(table.columns, source),
      ]
    : newTableColumns(source).map((column) => column.title);
  return titles.slice(0, importWidth(source));
}
