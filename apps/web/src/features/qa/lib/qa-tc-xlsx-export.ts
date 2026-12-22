import { type QaTcContent, type QaTcSheet } from '@polaris/schema';
import { qaTcCellDisplay } from '@/features/qa/lib/qa-tc-option-label';
import {
  QA_TC_RESULT_EMPTY_LABEL,
  QA_TC_RESULT_LABEL,
  columnTitleLabel,
} from '@/features/qa/lib/qa-tc-view';
import { hidesQaTcResult } from '@/features/qa/lib/qa-tc-selection-range';
import {
  qaTcXlsxBytes,
  type QaTcXlsxWriteSheet,
} from '@/features/qa/lib/qa-tc-xlsx-write';

function resultText(result: QaTcSheet['rows'][number]['result']): string {
  return result ? QA_TC_RESULT_LABEL[result] : QA_TC_RESULT_EMPTY_LABEL;
}

function sheetRows(sheet: QaTcSheet): string[][] {
  const hideResult = hidesQaTcResult(sheet);
  const header = [
    '행 이름',
    ...sheet.columns.map((column, index) => columnTitleLabel(index, column)),
    ...(hideResult ? [] : ['상태']),
    '비고',
  ];
  const rows = sheet.rows.map((row) => [
    row.name,
    ...sheet.columns.map((column) =>
      qaTcCellDisplay(column, row.cells[column.id] ?? ''),
    ),
    ...(hideResult ? [] : [resultText(row.result)]),
    row.note,
  ]);
  return [header, ...rows];
}

export function qaTcExportSheets(content: QaTcContent): QaTcXlsxWriteSheet[] {
  return content.sheets.map((sheet) => ({
    name: sheet.name,
    rows: sheetRows(sheet),
  }));
}

/** 현재 TC 통합 문서 xlsx 내려받기 */
export function downloadQaTcXlsx(content: QaTcContent, fileName: string): void {
  const bytes = qaTcXlsxBytes(qaTcExportSheets(content));
  const blob = new Blob([bytes as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
