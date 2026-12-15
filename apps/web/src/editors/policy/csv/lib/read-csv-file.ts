import type { PolicyImportSource } from '@polaris/doc-model';
import {
  CSV_DEFAULT_TABLE_TITLE,
  CSV_MAX_BYTES,
} from '@/editors/policy/csv/lib/csv-config';
import { parseCsv } from '@/editors/policy/csv/lib/parse-csv';

/** 고른 CSV: 새 표 이름 후보와 파싱한 행 */
export interface PickedCsv {
  readonly title: string;
  readonly rows: readonly (readonly string[])[];
}

export const isCsvTooLarge = (file: Blob): boolean => file.size > CSV_MAX_BYTES;

/** UTF-8(BOM 포함)로 읽고, 깨지면 한글 엑셀이 저장하는 EUC-KR(CP949)로 읽는다 */
export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('euc-kr').decode(bytes);
  }
}

const EXTENSION = /\.[^.]+$/;

export async function readCsvFile(file: File): Promise<PickedCsv> {
  return {
    title: file.name.replace(EXTENSION, '').trim() || CSV_DEFAULT_TABLE_TITLE,
    rows: parseCsv(decodeCsv(await file.arrayBuffer())),
  };
}

/** `첫 줄을 열 이름으로 사용`이면 첫 줄을 열 이름으로 뗀다 */
export function toImportSource(
  rows: readonly (readonly string[])[],
  useHeader: boolean,
): PolicyImportSource {
  return useHeader
    ? { header: rows[0] ?? [], rows: rows.slice(1) }
    : { header: [], rows };
}
