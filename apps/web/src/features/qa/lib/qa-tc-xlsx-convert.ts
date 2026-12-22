import {
  QA_TC_CELL_MAX,
  QA_TC_COLUMN_LIMIT,
  QA_TC_DEFAULT_SHEET_NAME,
  QA_TC_NAME_MAX,
  QA_TC_NOTE_MAX,
  QA_TC_ROW_LIMIT,
  QA_TC_SHEET_LIMIT,
  QA_TC_TITLE_MAX,
  type QaTcRow,
  type QaTcSheet,
} from '@polaris/schema';
import {
  xlsxTable,
  type QaTcXlsxSheet,
} from '@/features/qa/lib/qa-tc-xlsx-cells';
import {
  mapXlsxColumns,
  QaTcXlsxColumnKind,
  xlsxHeaderTable,
  xlsxResultValue,
  type QaTcHeaderRows,
  type QaTcXlsxColumn,
} from '@/features/qa/lib/qa-tc-xlsx-mapping';

export const QA_TC_XLSX_EMPTY = '가져올 내용이 없습니다.';
export const QA_TC_XLSX_LIMIT =
  '가져올 내용이 상한을 넘어 적용하지 않았습니다.';

export interface QaTcXlsxPreviewSheet {
  sheet: QaTcSheet;
  notices: string[];
}

export interface QaTcXlsxConversion {
  sheets: QaTcXlsxPreviewSheet[];
  error: string | null;
}

interface ColumnIds {
  column: QaTcXlsxColumn;
  id: string;
}

function buildRow(
  line: readonly string[],
  columns: readonly ColumnIds[],
  newId: () => string,
): QaTcRow {
  const row: QaTcRow = {
    id: newId(),
    name: '',
    result: null,
    note: '',
    cells: {},
  };
  for (const { column, id } of columns) {
    const value = line[column.index] ?? '';
    if (column.kind === QaTcXlsxColumnKind.cell) {
      if (value !== '') {
        row.cells[id] = value;
      }
    } else if (column.kind === QaTcXlsxColumnKind.note) {
      row.note = value;
    } else if (column.kind === QaTcXlsxColumnKind.name) {
      row.name = value;
    } else {
      row.result = xlsxResultValue(value) ?? null;
    }
  }
  return row;
}

function textTooLong(sheet: QaTcSheet): boolean {
  return (
    sheet.name.length > QA_TC_NAME_MAX ||
    sheet.columns.some((column) => column.title.length > QA_TC_TITLE_MAX) ||
    sheet.rows.some(
      (row) =>
        row.name.length > QA_TC_NAME_MAX ||
        row.note.length > QA_TC_NOTE_MAX ||
        Object.values(row.cells).some((value) => value.length > QA_TC_CELL_MAX),
    )
  );
}

function sheetLimit(sheet: QaTcSheet): boolean {
  return (
    sheet.columns.length > QA_TC_COLUMN_LIMIT ||
    sheet.rows.length > QA_TC_ROW_LIMIT ||
    textTooLong(sheet)
  );
}

function convertSheet(
  source: QaTcXlsxSheet,
  table: readonly (readonly string[])[],
  headerRows: QaTcHeaderRows,
  newId: () => string,
): QaTcXlsxPreviewSheet {
  const mapping = mapXlsxColumns(table, headerRows);
  const columns = mapping.columns.map((column) => ({
    column,
    id: newId(),
  }));
  const sheet: QaTcSheet = {
    id: newId(),
    name: source.name.trim() || QA_TC_DEFAULT_SHEET_NAME,
    columns: columns
      .filter(({ column }) => column.kind === QaTcXlsxColumnKind.cell)
      .map(({ column, id }) => ({ id, label: '', title: column.title })),
    rows: table.slice(headerRows).map((line) => buildRow(line, columns, newId)),
  };
  return { sheet, notices: mapping.notices };
}

/** 엑셀 시트들을 TC 새 시트로 변환하고 상한 검사 */
export function convertXlsxSheets(
  sources: readonly QaTcXlsxSheet[],
  headerRows: QaTcHeaderRows,
  newId: () => string = () => crypto.randomUUID(),
): QaTcXlsxConversion {
  const sheets = sources
    .filter((source) => source.data !== undefined)
    .map((source) => ({
      source,
      table: xlsxHeaderTable(xlsxTable(source.data ?? [])),
    }))
    .filter(({ table }) => table.length > 0)
    .map(({ source, table }) => convertSheet(source, table, headerRows, newId));
  if (sheets.length === 0) {
    return { sheets, error: QA_TC_XLSX_EMPTY };
  }
  if (
    sheets.length > QA_TC_SHEET_LIMIT ||
    sheets.some(({ sheet }) => sheetLimit(sheet))
  ) {
    return { sheets, error: QA_TC_XLSX_LIMIT };
  }
  return { sheets, error: null };
}
