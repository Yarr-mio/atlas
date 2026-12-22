import {
  QA_TC_DEFAULT_COLUMN_TITLES,
  QA_TC_DEFAULT_ROW_COUNT,
  qaTcColumnLabel,
  type QaTcContent,
  type QaTcResult,
} from '@polaris/schema';

export const QA_TC_REJECTED_TEXT =
  '변경을 저장하지 못해 마지막 정상 상태로 되돌렸습니다. 입력 내용을 확인해 주세요.';

export const QA_TC_RESULT_LABEL: Record<QaTcResult, string> = {
  pass: '성공',
  fail: '실패',
  in_progress: '진행 중',
};

export const QA_TC_RESULT_EMPTY_LABEL = '할 일';

export const QA_TC_RESULT_EMPTY = 'none';

export const QA_TC_EMPTY_PANEL = '입력한 내용이 없습니다';

export function rowNameLabel(name: string, index: number): string {
  return name.trim() === '' ? String(index + 1) : name;
}

export function columnHeadLabel(index: number, label: string): string {
  return qaTcColumnLabel(index, label);
}

/** 한 줄 열 제목, title이 있으면 title, 없으면 label 또는 A/B/C */
export function columnTitleLabel(
  index: number,
  column: { title: string; label: string },
): string {
  if (column.title.trim() !== '') {
    return column.title;
  }
  return columnHeadLabel(index, column.label);
}

export function nextSheetName(content: QaTcContent): string {
  const names = new Set(content.sheets.map((sheet) => sheet.name));
  let number = content.sheets.length + 1;
  while (names.has(`시트${number}`)) {
    number += 1;
  }
  return `시트${number}`;
}

/** 추가 시트의 기본 열과 빈 행 */
export function newQaTcSheetInput(name: string) {
  return {
    sheetId: crypto.randomUUID(),
    name,
    columns: QA_TC_DEFAULT_COLUMN_TITLES.map((title) => ({
      id: crypto.randomUUID(),
      label: '',
      title,
      type: 'text' as const,
    })),
    rows: Array.from({ length: QA_TC_DEFAULT_ROW_COUNT }, () => ({
      id: crypto.randomUUID(),
      name: '',
    })),
  };
}

export function syncStatusLabel(input: {
  synced: boolean;
  pending: boolean;
  disconnected: boolean;
}): string {
  if (input.disconnected) {
    return '연결 끊김';
  }
  if (!input.synced) {
    return '연결 중';
  }
  return input.pending ? '반영 중' : '반영됨';
}
