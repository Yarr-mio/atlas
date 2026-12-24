import { QaCaseSeq, type QaTcSheet, type QaTcWorkbook } from '@polaris/schema';
import { MCP_MAX_CHUNK_CHARS } from '@/mcp/core/chunking.ts';

const QA_KEY_PATTERN = /^QA-(\d+)$/i;

export function parseQaKey(raw: string): number | null {
  const match = QA_KEY_PATTERN.exec(raw);
  if (!match) {
    return null;
  }
  const parsed = QaCaseSeq.safeParse(match[1]);
  return parsed.success ? parsed.data : null;
}

export function resolveQaTargetSeq(input: {
  seq?: number | undefined;
  qaKey?: string | undefined;
}): number | null {
  if (input.seq !== undefined) {
    return input.seq;
  }
  return input.qaKey ? parseQaKey(input.qaKey) : null;
}

export function summarizeSheets(workbook: QaTcWorkbook) {
  return workbook.content.sheets.map((sheet) => ({
    id: sheet.id,
    name: sheet.name,
    columnCount: sheet.columns.length,
    rowCount: sheet.rows.length,
  }));
}

export function summarizeWorkbook(workbook: QaTcWorkbook) {
  return {
    version: workbook.version,
    updatedAt: workbook.updatedAt,
    updatedBy: workbook.updatedBy,
    updatedActorKind: workbook.updatedActorKind,
    updatedViaGrantId: workbook.updatedViaGrantId,
    sheetCount: workbook.content.sheets.length,
    sheets: summarizeSheets(workbook),
  };
}

export function sliceSheetRows(
  sheet: QaTcSheet,
  offset: number,
  limit: number,
) {
  const totalRows = sheet.rows.length;
  const clampedOffset = Math.min(offset, totalRows);
  const endLimit = Math.min(clampedOffset + limit, totalRows);
  const rows: QaTcSheet['rows'] = [];
  let usedChars = 0;
  let truncatedBySize = false;

  for (let i = clampedOffset; i < endLimit; i++) {
    const row = sheet.rows[i]!;
    const rowChars = JSON.stringify(row).length;
    if (rows.length > 0 && usedChars + rowChars > MCP_MAX_CHUNK_CHARS) {
      truncatedBySize = true;
      break;
    }
    rows.push(row);
    usedChars += rowChars;
  }

  const nextIndex = clampedOffset + rows.length;
  const hasMore = nextIndex < totalRows;
  return {
    id: sheet.id,
    name: sheet.name,
    columns: sheet.columns,
    totalRows,
    offset: clampedOffset,
    returnedRows: rows.length,
    hasMore,
    nextOffset: hasMore ? nextIndex : null,
    truncatedBySize,
    rows,
  };
}
