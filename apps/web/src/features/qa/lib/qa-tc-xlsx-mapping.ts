import type { QaTcResult } from '@polaris/schema';

export type QaTcHeaderRows = 1 | 2;

export const QaTcXlsxColumnKind = {
  cell: 'cell',
  result: 'result',
  note: 'note',
  name: 'name',
  envResult: 'env_result',
} as const;

export type QaTcXlsxColumnKind =
  (typeof QaTcXlsxColumnKind)[keyof typeof QaTcXlsxColumnKind];

export interface QaTcXlsxColumn {
  index: number;
  title: string;
  kind: QaTcXlsxColumnKind;
}

export interface QaTcXlsxMapping {
  columns: QaTcXlsxColumn[];
  notices: string[];
}

const FIXED_TITLE: Record<string, QaTcXlsxColumnKind> = {
  결과: QaTcXlsxColumnKind.result,
  비고: QaTcXlsxColumnKind.note,
  '행 이름': QaTcXlsxColumnKind.name,
  'tc id': QaTcXlsxColumnKind.name,
  아이디: QaTcXlsxColumnKind.name,
  id: QaTcXlsxColumnKind.name,
};

const HEADER_SEARCH_ROWS = 10;

const RESULT_VALUES: Record<string, QaTcResult | null> = {
  '진행 전': null,
  성공: 'pass',
  실패: 'fail',
  '진행 중': 'in_progress',
  pass: 'pass',
  fail: 'fail',
  'in progress': 'in_progress',
};

const UNKNOWN_RESULT =
  '결과 열에 알 수 없는 값이 있어 일반 열로 원문을 보존합니다.';
const DUPLICATE_FIXED: Record<string, string> = {
  [QaTcXlsxColumnKind.result]:
    '결과 열이 여러 개라 일반 열로 원문을 보존합니다.',
  [QaTcXlsxColumnKind.note]: '비고 열이 여러 개라 일반 열로 원문을 보존합니다.',
  [QaTcXlsxColumnKind.name]:
    '행 이름 열이 여러 개라 일반 열로 원문을 보존합니다.',
};

/** 결과 문구를 저장 값으로 변환, 알 수 없는 값은 undefined */
export function xlsxResultValue(text: string): QaTcResult | null | undefined {
  const key = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (key === '') {
    return null;
  }
  return Object.hasOwn(RESULT_VALUES, key) ? RESULT_VALUES[key] : undefined;
}

/** 병합된 위 제목을 오른쪽 빈 칸으로 이어 적용 */
function fillMerged(row: readonly string[]): string[] {
  const filled: string[] = [];
  let previous = '';
  for (const cell of row) {
    const text = cell.trim();
    previous = text === '' ? previous : text;
    filled.push(previous);
  }
  return filled;
}

function combine(top: string, bottom: string): string {
  if (top === '' || top === bottom) {
    return bottom === '' ? top : bottom;
  }
  return bottom === '' ? top : `${top} ${bottom}`;
}

export function xlsxHeaderTitles(
  table: readonly (readonly string[])[],
  headerRows: QaTcHeaderRows,
): string[] {
  const top = table[0] ?? [];
  if (headerRows === 1) {
    return top.map((cell) => cell.trim());
  }
  const upper = fillMerged(top);
  const lower = table[1] ?? [];
  const width = Math.max(upper.length, lower.length);
  return Array.from({ length: width }, (_, index) =>
    combine(upper[index] ?? '', (lower[index] ?? '').trim()),
  );
}

function titleKey(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

function fixedKind(title: string): QaTcXlsxColumnKind {
  const key = titleKey(title);
  if (Object.hasOwn(FIXED_TITLE, key)) {
    return FIXED_TITLE[key] ?? QaTcXlsxColumnKind.cell;
  }
  return Object.hasOwn(FIXED_TITLE, title.trim())
    ? (FIXED_TITLE[title.trim()] ?? QaTcXlsxColumnKind.cell)
    : QaTcXlsxColumnKind.cell;
}

const ID_TITLES = new Set(['tc id', 'id', '아이디']);

function isTcId(title: string): boolean {
  return ID_TITLES.has(titleKey(title));
}

/** TC ID 머리글 위의 제목 행을 뺀 표, TC ID가 없으면 원래 표 */
export function xlsxHeaderTable(
  table: readonly (readonly string[])[],
): readonly (readonly string[])[] {
  const limit = Math.min(table.length, HEADER_SEARCH_ROWS);
  for (let index = 0; index < limit; index += 1) {
    const row = table[index] ?? [];
    const filled = row.filter((cell) => cell.trim() !== '').length;
    if (filled > 1 && row.some(isTcId)) {
      return table.slice(index);
    }
  }
  return table;
}

function unknownResult(
  table: readonly (readonly string[])[],
  headerRows: QaTcHeaderRows,
  index: number,
): boolean {
  return xlsxHeaderTable(table)
    .slice(headerRows)
    .some((row) => xlsxResultValue(row[index] ?? '') === undefined);
}

/** 열 제목으로 고정 칸과 일반 열을 나누는 매핑, 환경별 결과 열은 일반 열 */
export function mapXlsxColumns(
  table: readonly (readonly string[])[],
  headerRows: QaTcHeaderRows,
): QaTcXlsxMapping {
  const titles = xlsxHeaderTitles(xlsxHeaderTable(table), headerRows);
  const kinds = titles.map(fixedKind);
  const notices = new Set<string>();
  const columns = titles.map((title, index) => {
    let kind = kinds[index] ?? QaTcXlsxColumnKind.cell;
    if (
      kind !== QaTcXlsxColumnKind.cell &&
      kinds.filter((item) => item === kind).length > 1
    ) {
      notices.add(DUPLICATE_FIXED[kind] ?? '');
      kind = QaTcXlsxColumnKind.cell;
    } else if (
      kind === QaTcXlsxColumnKind.result &&
      unknownResult(table, headerRows, index)
    ) {
      notices.add(UNKNOWN_RESULT);
      kind = QaTcXlsxColumnKind.cell;
    }
    return { index, title, kind };
  });
  return { columns, notices: [...notices].filter((notice) => notice !== '') };
}
