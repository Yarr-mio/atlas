export type QaTcXlsxValue = string | number | boolean | Date | null;

export interface QaTcXlsxSheet {
  name: string;
  /** 차트 시트는 데이터가 없음 */
  data?: readonly (readonly QaTcXlsxValue[])[];
}

const DATE_PAD = 2;
const YEAR_PAD = 4;

function pad(value: number): string {
  return String(value).padStart(DATE_PAD, '0');
}

/** 날짜 셀의 UTC 기준 연월일 변환, 시간대에 따른 하루 밀림 방지 */
export function xlsxDateText(value: Date): string {
  const year = String(value.getUTCFullYear()).padStart(YEAR_PAD, '0');
  return `${year}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
}

export function xlsxCellText(value: QaTcXlsxValue | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (value instanceof Date) {
    return xlsxDateText(value);
  }
  if (typeof value === 'boolean') {
    return value ? 'TRUE' : 'FALSE';
  }
  return String(value);
}

function rowEmpty(row: readonly string[]): boolean {
  return row.every((cell) => cell.trim() === '');
}

/** 셀을 문자열 표로 바꾸고 끝의 빈 행과 빈 열 제거, 가운데 빈 행은 유지 */
export function xlsxTable(
  data: readonly (readonly QaTcXlsxValue[])[],
): string[][] {
  const rows = data.map((row) => row.map((cell) => xlsxCellText(cell)));
  let width = 0;
  for (const row of rows) {
    row.forEach((cell, index) => {
      if (cell.trim() !== '') {
        width = Math.max(width, index + 1);
      }
    });
  }
  let height = rows.length;
  while (height > 0 && rowEmpty(rows[height - 1] ?? [])) {
    height -= 1;
  }
  return rows.slice(0, height).map((row) => {
    const cells = row.slice(0, width);
    while (cells.length < width) {
      cells.push('');
    }
    return cells;
  });
}
