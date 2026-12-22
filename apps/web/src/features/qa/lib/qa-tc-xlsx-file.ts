import type { QaTcXlsxSheet } from '@/features/qa/lib/qa-tc-xlsx-cells';
import { clearMergedCells } from '@/features/qa/lib/qa-tc-xlsx-merges';
import {
  QA_TC_XLSX_BROKEN,
  QA_TC_XLSX_MAX_BYTES,
  QA_TC_XLSX_TOO_LARGE,
  xlsxArchiveProblem,
} from '@/features/qa/lib/qa-tc-xlsx-zip';

export const QA_TC_XLSX_ACCEPT =
  '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const QA_TC_XLSX_EXTENSION = '.xlsx만 가져올 수 있습니다.';

const EXTENSION = /\.xlsx$/i;

export interface QaTcXlsxRead {
  sheets: QaTcXlsxSheet[];
  error: string | null;
}

export function isXlsxName(name: string): boolean {
  return EXTENSION.test(name);
}

/** 브라우저에서 xlsx 파일을 읽어 시트별 값으로 변환, 원본은 저장하지 않음 */
export async function readXlsxFile(file: File): Promise<QaTcXlsxRead> {
  if (!isXlsxName(file.name)) {
    return { sheets: [], error: QA_TC_XLSX_EXTENSION };
  }
  if (file.size > QA_TC_XLSX_MAX_BYTES) {
    return { sheets: [], error: QA_TC_XLSX_TOO_LARGE };
  }
  if (file.size === 0) {
    return { sheets: [], error: '빈 파일은 가져올 수 없습니다.' };
  }
  try {
    const bytes = await file.arrayBuffer();
    const problem = xlsxArchiveProblem(bytes);
    if (problem) {
      return { sheets: [], error: problem };
    }
    const { default: read } = await import('read-excel-file/browser');
    const sheets = await read(bytes, { trim: false });
    return {
      sheets: await clearMergedCells(
        bytes,
        sheets.map((sheet) => ({
          name: sheet.sheet,
          data: sheet.data,
        })),
      ),
      error: null,
    };
  } catch {
    return { sheets: [], error: QA_TC_XLSX_BROKEN };
  }
}
