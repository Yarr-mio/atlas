import { qaTcEnvResultValue, type QaTcResult } from '@polaris/schema';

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

const HEADER_SEARCH_ROWS = 10;
const TWO_HEADER_ROWS = 2;
const TC_VALUE = /^tc[-_]/i;
const TC_ID_KEY = 'tc id';
const TC_ID_PREFIX = 'tc id ';

const UNKNOWN_RESULT =
  '결과 열에 알 수 없는 값이 있어 일반 열로 원문을 보존합니다.';
const DUPLICATE_FIXED: Record<string, string> = {
  [QaTcXlsxColumnKind.result]:
    '결과 열이 여러 개라 일반 열로 원문을 보존합니다.',
  [QaTcXlsxColumnKind.note]: '비고 열이 여러 개라 일반 열로 원문을 보존합니다.',
  [QaTcXlsxColumnKind.name]:
    '행 이름 열이 여러 개라 일반 열로 원문을 보존합니다.',
};

const NAME_TITLES = new Set([
  '행 이름',
  'tc id',
  'tcid',
  'tc-id',
  'id',
  '아이디',
  'case id',
  'test case id',
]);

const RESULT_TITLES = new Set(['결과', '상태', 'result', 'pass/fail']);
const NOTE_TITLES = new Set(['비고', 'note']);

/** 결과 문구를 저장 값으로 변환, 알 수 없는 값은 undefined */
export function xlsxResultValue(text: string): QaTcResult | null | undefined {
  return qaTcEnvResultValue(text);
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
  return title.trim().toLowerCase().replace(/[_]+/g, ' ').replace(/\s+/g, ' ');
}

function compactKey(title: string): string {
  return titleKey(title).replace(/[\s-]+/g, '');
}

function isNameTitle(title: string): boolean {
  const key = titleKey(title);
  if (NAME_TITLES.has(key) || NAME_TITLES.has(compactKey(title))) {
    return true;
  }
  return key === TC_ID_KEY || key.startsWith(TC_ID_PREFIX);
}

function isResultTitle(title: string): boolean {
  return RESULT_TITLES.has(titleKey(title));
}

function fixedKind(title: string): QaTcXlsxColumnKind {
  if (isNameTitle(title)) {
    return QaTcXlsxColumnKind.name;
  }
  if (isResultTitle(title)) {
    return QaTcXlsxColumnKind.result;
  }
  if (NOTE_TITLES.has(titleKey(title))) {
    return QaTcXlsxColumnKind.note;
  }
  return QaTcXlsxColumnKind.cell;
}

function isTcId(title: string): boolean {
  return isNameTitle(title);
}

/** TC ID 머리글 위의 제목 행을 뺀 표, TC ID가 없으면 원래 표 */
export function xlsxHeaderTable(
  table: readonly (readonly string[])[],
): readonly (readonly string[])[] {
  const limit = Math.min(table.length, HEADER_SEARCH_ROWS);
  for (let index = 0; index < limit; index += 1) {
    const row = table[index] ?? [];
    if (row.some(isTcId)) {
      return table.slice(index);
    }
  }
  return table;
}

function looksLikeDataRow(row: readonly string[]): boolean {
  return row.some((cell) => TC_VALUE.test(cell.trim()));
}

/** 머리글 2줄인데 둘째 줄이 데이터면 1줄로 봄 */
export function xlsxEffectiveHeaderRows(
  table: readonly (readonly string[])[],
  headerRows: QaTcHeaderRows,
): QaTcHeaderRows {
  if (headerRows !== TWO_HEADER_ROWS) {
    return headerRows;
  }
  return looksLikeDataRow(table[1] ?? []) ? 1 : TWO_HEADER_ROWS;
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
  const headed = xlsxHeaderTable(table);
  const rows = xlsxEffectiveHeaderRows(headed, headerRows);
  const titles = xlsxHeaderTitles(headed, rows);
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
      unknownResult(table, rows, index)
    ) {
      notices.add(UNKNOWN_RESULT);
      kind = QaTcXlsxColumnKind.cell;
    }
    return { index, title, kind };
  });
  return { columns, notices: [...notices].filter((notice) => notice !== '') };
}
