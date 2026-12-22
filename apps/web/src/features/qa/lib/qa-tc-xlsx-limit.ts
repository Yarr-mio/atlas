import { projectQaTc, qaTcRemovableDefaultSheet } from '@polaris/doc-model';
import {
  QA_TC_CONTENT_MAX_BYTES,
  QA_TC_SHEET_LIMIT,
  QaTcContent,
  type QaTcContent as QaTcContentValue,
  type QaTcSheet,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { QA_TC_XLSX_LIMIT } from '@/features/qa/lib/qa-tc-xlsx-convert';

/** 현재 문서에 가져온 시트를 더한 결과의 시트 수와 크기 상한 검사 */
export function xlsxImportProblem(
  doc: Y.Doc,
  sheets: readonly QaTcSheet[],
  defaultSheetId: string | null,
): string | null {
  const current = projectQaTc(doc);
  const removed = qaTcRemovableDefaultSheet(current, defaultSheetId);
  const next: QaTcContentValue = {
    sheets: [
      ...current.sheets.filter((sheet) => sheet.id !== removed),
      ...sheets,
    ],
  };
  const bytes = new TextEncoder().encode(JSON.stringify(next)).length;
  if (
    next.sheets.length > QA_TC_SHEET_LIMIT ||
    bytes > QA_TC_CONTENT_MAX_BYTES ||
    !QaTcContent.safeParse(next).success
  ) {
    return QA_TC_XLSX_LIMIT;
  }
  return null;
}
