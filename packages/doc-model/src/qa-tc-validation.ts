import {
  QA_TC_CELL_MAX,
  QA_TC_COLUMN_LIMIT,
  QA_TC_CONTENT_MAX_BYTES,
  QA_TC_LABEL_MAX,
  QA_TC_NAME_MAX,
  QA_TC_NOTE_MAX,
  QA_TC_ROW_LIMIT,
  QA_TC_SHEET_LIMIT,
  QA_TC_TITLE_MAX,
  QaTcContent,
  QaTcColumnTypeName,
  QaTcOption,
  QaTcResult,
  QaTcRowLinks,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  QA_TC_CELL_PREFIX,
  projectQaTc,
  qaTcTypeOf,
  QaTcItemType,
  QaTcKey,
} from './qa-tc-structure.ts';
import { isLive, itemsOf, type ItemMap } from './structure.ts';

export interface QaTcCheck {
  ok: boolean;
  reason?: 'invalid' | 'limit';
  message?: string;
}

const Id = {
  safeParse: (value: string) => ({
    success:
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      ),
  }),
};
const TYPES = new Set<string>(Object.values(QaTcItemType));

function textLimit(item: ItemMap, key: string, max: number): boolean {
  const value = item.get(key);
  return typeof value === 'string' && value.length <= max;
}

function validItem(id: string, item: ItemMap): boolean {
  if (!Id.safeParse(id).success) {
    return false;
  }
  const type = qaTcTypeOf(item);
  if (type === QaTcItemType.sheet) {
    return textLimit(item, QaTcKey.Name, QA_TC_NAME_MAX);
  }
  if (typeof item.get(QaTcKey.Sheet) !== 'string') {
    return false;
  }
  if (type === QaTcItemType.column) {
    return validColumn(item);
  }
  return validRow(item);
}

function validColumn(item: ItemMap): boolean {
  return (
    textLimit(item, QaTcKey.Label, QA_TC_LABEL_MAX) &&
    textLimit(item, QaTcKey.Title, QA_TC_TITLE_MAX) &&
    validColumnMeta(item)
  );
}

function validRow(item: ItemMap): boolean {
  const result = item.get(QaTcKey.Result) ?? null;
  return (
    textLimit(item, QaTcKey.Name, QA_TC_NAME_MAX) &&
    textLimit(item, QaTcKey.Note, QA_TC_NOTE_MAX) &&
    (result === null || QaTcResult.safeParse(result).success) &&
    validLinks(item) &&
    validBlocker(item)
  );
}

function parseStored(text: unknown): unknown {
  if (typeof text !== 'string' || text === '') {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function validColumnMeta(item: ItemMap): boolean {
  const type = item.get(QaTcKey.TypeName);
  if (type !== undefined && !QaTcColumnTypeName.safeParse(type).success) {
    return false;
  }
  const options = parseStored(item.get(QaTcKey.Options));
  return options === undefined || QaTcOption.array().safeParse(options).success;
}

function validLinks(item: ItemMap): boolean {
  const links = parseStored(item.get(QaTcKey.Links));
  return links === undefined || QaTcRowLinks.safeParse(links).success;
}

function validBlocker(item: ItemMap): boolean {
  const blocker = item.get(QaTcKey.Blocker);
  return blocker === undefined || typeof blocker === 'boolean';
}

function validCells(item: ItemMap): boolean {
  for (const [key, value] of item.entries()) {
    if (!key.startsWith(QA_TC_CELL_PREFIX)) {
      continue;
    }
    const columnId = key.slice(QA_TC_CELL_PREFIX.length);
    if (
      !Id.safeParse(columnId).success ||
      typeof value !== 'string' ||
      value.length > QA_TC_CELL_MAX
    ) {
      return false;
    }
  }
  return true;
}

function structureProblem(doc: Y.Doc): string | undefined {
  const items = itemsOf(doc);
  for (const [id, item] of items.entries()) {
    const type = qaTcTypeOf(item);
    if (typeof type !== 'string' || !TYPES.has(type) || !validItem(id, item)) {
      return 'TC 항목 구조가 올바르지 않습니다.';
    }
    if (type === QaTcItemType.row && !validCells(item)) {
      return '셀 값이 올바르지 않습니다.';
    }
    if (type !== QaTcItemType.sheet) {
      const parent = items.get(String(item.get(QaTcKey.Sheet)));
      if (!parent || qaTcTypeOf(parent) !== QaTcItemType.sheet) {
        return '항목이 속한 시트를 찾을 수 없습니다.';
      }
    }
  }
  return undefined;
}

function liveSheets(
  doc: Y.Doc,
): Map<string, { columns: number; rows: number }> {
  const sheets = new Map<string, { columns: number; rows: number }>();
  for (const [id, item] of itemsOf(doc).entries()) {
    if (isLive(item) && qaTcTypeOf(item) === QaTcItemType.sheet) {
      sheets.set(id, { columns: 0, rows: 0 });
    }
  }
  return sheets;
}

function limitProblem(doc: Y.Doc): string | undefined {
  const sheets = liveSheets(doc);
  if (sheets.size > QA_TC_SHEET_LIMIT) {
    return `시트는 ${QA_TC_SHEET_LIMIT}개까지입니다.`;
  }
  for (const item of itemsOf(doc).values()) {
    const counts = sheets.get(String(item.get(QaTcKey.Sheet)));
    if (counts && isLive(item)) {
      const type = qaTcTypeOf(item);
      counts.columns += type === QaTcItemType.column ? 1 : 0;
      counts.rows += type === QaTcItemType.row ? 1 : 0;
    }
  }
  for (const counts of sheets.values()) {
    if (counts.columns > QA_TC_COLUMN_LIMIT || counts.rows > QA_TC_ROW_LIMIT) {
      return '시트의 열 또는 행 개수가 상한을 넘었습니다.';
    }
  }
  return undefined;
}

/** TC Y.Doc 구조, 필드, 상한 검증 */
export function checkQaTcDoc(doc: Y.Doc): QaTcCheck {
  const invalid = structureProblem(doc);
  if (invalid) {
    return { ok: false, reason: 'invalid', message: invalid };
  }
  const exceeded = limitProblem(doc);
  if (exceeded) {
    return { ok: false, reason: 'limit', message: exceeded };
  }
  const content = QaTcContent.safeParse(projectQaTc(doc));
  if (!content.success) {
    return {
      ok: false,
      reason: 'invalid',
      message: 'TC 통합 문서 내용이 올바르지 않습니다.',
    };
  }
  const bytes = new TextEncoder().encode(JSON.stringify(content.data)).length;
  if (bytes > QA_TC_CONTENT_MAX_BYTES) {
    return {
      ok: false,
      reason: 'limit',
      message: 'TC 통합 문서 크기가 상한을 넘었습니다.',
    };
  }
  return { ok: true };
}
