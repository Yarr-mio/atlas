import { randomUUID } from 'node:crypto';
import {
  QA_TC_DEFAULT_COLUMN_TITLES,
  QA_TC_DEFAULT_ROW_COUNT,
  QA_TC_DEFAULT_SHEET_NAME,
  type QaTcContent,
  type QaTcRow,
} from '@polaris/schema';

function emptyRow(id: string = randomUUID()): QaTcRow {
  return { id, name: '', result: null, note: '', cells: {} };
}

/** 새 TC 통합 문서 기본 내용 */
export function defaultQaTcContent(): QaTcContent {
  return {
    sheets: [
      {
        id: randomUUID(),
        name: QA_TC_DEFAULT_SHEET_NAME,
        columns: QA_TC_DEFAULT_COLUMN_TITLES.map((title) => ({
          id: randomUUID(),
          label: '',
          title,
          type: 'text' as const,
        })),
        rows: Array.from({ length: QA_TC_DEFAULT_ROW_COUNT }, () => emptyRow()),
      },
    ],
  };
}

export { emptyRow };
