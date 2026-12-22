import type {
  QaTcXlsxSheet,
  QaTcXlsxValue,
} from '@/features/qa/lib/qa-tc-xlsx-cells';
import { zipEntries, zipEntryText } from '@/features/qa/lib/qa-tc-xlsx-archive';

interface MergeRange {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

const WORKBOOK = 'xl/workbook.xml';
const WORKBOOK_RELS = 'xl/_rels/workbook.xml.rels';
const TAG = /<(?:[\w]+:)?(sheet|Relationship|mergeCell)\b([^>]*)\/?>/g;
const ATTRIBUTE = /([\w:]+)="([^"]*)"/g;
const CELL_REF = /^\$?([A-Z]+)\$?(\d+)$/i;
const ALPHABET = 26;
const UPPERCASE_A = 65;
const ATTRIBUTE_KEY = 1;
const ATTRIBUTE_VALUE = 2;
const TAG_NAME = 1;
const TAG_ATTRIBUTES = 2;
const REF_COLUMN = 1;
const REF_ROW = 2;

function attributes(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of text.matchAll(ATTRIBUTE)) {
    result[match[ATTRIBUTE_KEY] ?? ''] = decodeXml(
      match[ATTRIBUTE_VALUE] ?? '',
    );
  }
  return result;
}

function decodeXml(text: string): string {
  return text
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function tags(xml: string, name: string): Record<string, string>[] {
  return [...xml.matchAll(TAG)]
    .filter((match) => match[TAG_NAME] === name)
    .map((match) => attributes(match[TAG_ATTRIBUTES] ?? ''));
}

function sheetPath(target: string): string {
  const path = target.replace(/^\/+/, '');
  return path.startsWith('xl/') ? path : `xl/${path}`;
}

function columnIndex(letters: string): number {
  let index = 0;
  for (const letter of letters.toUpperCase()) {
    index = index * ALPHABET + letter.charCodeAt(0) - UPPERCASE_A + 1;
  }
  return index - 1;
}

function cellPosition(ref: string): { row: number; column: number } | null {
  const match = CELL_REF.exec(ref);
  if (!match) {
    return null;
  }
  return {
    column: columnIndex(match[REF_COLUMN] ?? ''),
    row: Number(match[REF_ROW]) - 1,
  };
}

function mergeRange(ref: string): MergeRange | null {
  const [from, to] = ref.split(':');
  const start = cellPosition(from ?? '');
  const end = cellPosition(to ?? from ?? '');
  if (!start || !end) {
    return null;
  }
  return {
    top: Math.min(start.row, end.row),
    left: Math.min(start.column, end.column),
    bottom: Math.max(start.row, end.row),
    right: Math.max(start.column, end.column),
  };
}

function clearRange(data: QaTcXlsxValue[][], range: MergeRange): void {
  for (
    let row = range.top;
    row <= range.bottom && row < data.length;
    row += 1
  ) {
    const line = data[row];
    if (!line) {
      continue;
    }
    for (
      let column = range.left;
      column <= range.right && column < line.length;
      column += 1
    ) {
      if (row !== range.top || column !== range.left) {
        line[column] = null;
      }
    }
  }
}

async function sheetPaths(
  bytes: ArrayBuffer,
  entries: ReturnType<typeof zipEntries>,
): Promise<Map<string, string>> {
  const workbook = (await zipEntryText(bytes, entries, WORKBOOK)) ?? '';
  const rels = (await zipEntryText(bytes, entries, WORKBOOK_RELS)) ?? '';
  const targets = new Map(
    tags(rels, 'Relationship').map((item) => [
      item.Id ?? '',
      sheetPath(item.Target ?? ''),
    ]),
  );
  const paths = new Map<string, string>();
  for (const sheet of tags(workbook, 'sheet')) {
    const id = sheet['r:id'] ?? sheet.id ?? '';
    const path = targets.get(id);
    if (path && sheet.name !== undefined) {
      paths.set(sheet.name, path);
    }
  }
  return paths;
}

async function mergesOf(
  bytes: ArrayBuffer,
  entries: ReturnType<typeof zipEntries>,
  path: string,
): Promise<MergeRange[]> {
  const xml = await zipEntryText(bytes, entries, path);
  if (!xml) {
    return [];
  }
  return tags(xml, 'mergeCell')
    .map((item) => mergeRange(item.ref ?? ''))
    .filter((range): range is MergeRange => range !== null);
}

/** 병합 범위에서 왼쪽 위 첫 칸을 뺀 나머지 칸의 값 제거 */
export async function clearMergedCells(
  bytes: ArrayBuffer,
  sheets: readonly QaTcXlsxSheet[],
): Promise<QaTcXlsxSheet[]> {
  const entries = zipEntries(bytes);
  const paths = await sheetPaths(bytes, entries);
  const result: QaTcXlsxSheet[] = [];
  for (const sheet of sheets) {
    const path = paths.get(sheet.name);
    if (!sheet.data || !path) {
      result.push(sheet);
      continue;
    }
    const data = sheet.data.map((row) => [...row]);
    for (const range of await mergesOf(bytes, entries, path)) {
      clearRange(data, range);
    }
    result.push({ ...sheet, data });
  }
  return result;
}
