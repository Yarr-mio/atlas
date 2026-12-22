import {
  QaTcColumnKind,
  qaTcEnvNameKey,
  qaTcEnvResultValue,
  type QaTcSheet,
} from '@polaris/schema';
import type { QaTcXlsxPreviewSheet } from '@/features/qa/lib/qa-tc-xlsx-convert';

function unifiedCells(
  row: QaTcSheet['rows'][number],
  envIds: ReadonlySet<string>,
) {
  const cells = { ...row.cells };
  for (const id of envIds) {
    const value = cells[id];
    if (value === undefined) {
      continue;
    }
    const parsed = qaTcEnvResultValue(value);
    if (parsed === null) {
      delete cells[id];
    } else if (parsed !== undefined) {
      cells[id] = parsed;
    }
  }
  return { ...row, cells };
}

/** 미리보기에서 고른 일반 열을 환경별 결과 열로 바꾸고 결과 값을 통일 */
export function applyXlsxEnvColumns(
  preview: readonly QaTcXlsxPreviewSheet[],
  selected: ReadonlySet<string>,
): { sheets: QaTcSheet[]; error: string | null } {
  const sheets: QaTcSheet[] = [];
  for (const item of preview) {
    const names = new Set<string>();
    const envIds = new Set(
      item.sheet.columns
        .filter((column) => selected.has(column.id))
        .map((column) => column.id),
    );
    for (const column of item.sheet.columns) {
      if (!envIds.has(column.id)) {
        continue;
      }
      const candidate = item.candidates.find(
        (entry) => entry.columnId === column.id,
      );
      if (!candidate?.convertible) {
        return {
          sheets: [],
          error: `${item.sheet.name} 시트의 ${column.title || '이름 없는'} 열에 결과 표기가 아닌 값이 있어 환경별 결과 열로 지정할 수 없습니다.`,
        };
      }
      const key = qaTcEnvNameKey(column.title || column.label);
      if (key !== '' && names.has(key)) {
        return {
          sheets: [],
          error: `${item.sheet.name} 시트에 같은 이름의 환경별 결과 열이 있습니다.`,
        };
      }
      names.add(key);
    }
    const normal = item.sheet.columns.filter(
      (column) => !envIds.has(column.id),
    );
    const env = item.sheet.columns
      .filter((column) => envIds.has(column.id))
      .map((column) => ({ ...column, kind: QaTcColumnKind.envResult }));
    sheets.push({
      ...item.sheet,
      columns: [...normal, ...env],
      rows: item.sheet.rows.map((row) => unifiedCells(row, envIds)),
    });
  }
  return { sheets, error: null };
}
