import {
  QaTcColumnKind,
  QaTcColumnTypeName,
  QaTcOption,
  QaTcRowLinks,
  type QaTcContent,
} from '@polaris/schema';
import * as Y from 'yjs';
import {
  ensureSchemaVersion,
  isLive,
  itemsOf,
  ItemKey,
  type ItemMap,
  type ItemValue,
} from './structure.ts';

export const QA_TC_CELL_PREFIX = 'cell:';

export const QaTcItemType = {
  sheet: 'qa_tc_sheet',
  column: 'qa_tc_column',
  row: 'qa_tc_row',
} as const;

export const QaTcKey = {
  Type: 'type',
  Sheet: 'sheet',
  Name: 'name',
  Label: 'label',
  Title: 'title',
  Result: 'result',
  Note: 'note',
  Kind: 'kind',
  TypeName: 'columnType',
  Options: 'options',
  Links: 'links',
  Blocker: 'blocker',
} as const;

export function isQaTcEnvColumn(item: ItemMap): boolean {
  return item.get(QaTcKey.Kind) === QaTcColumnKind.envResult;
}

/** 일반 열 뒤에 환경별 결과 열을 모은 순서 */
export function orderQaTcColumns(columns: readonly QaTcEntry[]): QaTcEntry[] {
  return [
    ...columns.filter((column) => !isQaTcEnvColumn(column.item)),
    ...columns.filter((column) => isQaTcEnvColumn(column.item)),
  ];
}

export const qaTcCellKey = (columnId: string): string =>
  `${QA_TC_CELL_PREFIX}${columnId}`;

export interface QaTcEntry {
  readonly id: string;
  readonly item: ItemMap;
  readonly pos: string;
}

export function qaTcTypeOf(item: ItemMap): unknown {
  return item.get(QaTcKey.Type);
}

export function qaTcEntries(
  doc: Y.Doc,
  type: string,
  includeDeleted = false,
): QaTcEntry[] {
  const entries: QaTcEntry[] = [];
  for (const [id, item] of itemsOf(doc).entries()) {
    if (qaTcTypeOf(item) === type && (includeDeleted || isLive(item))) {
      entries.push({
        id,
        item,
        pos: String(item.get(ItemKey.Pos) ?? ''),
      });
    }
  }
  return entries.sort((a, b) => {
    if (a.pos !== b.pos) {
      return a.pos < b.pos ? -1 : 1;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function qaTcText(item: ItemMap, key: string): string {
  const value = item.get(key);
  return typeof value === 'string' ? value : '';
}

export function qaTcChildren(
  doc: Y.Doc,
  sheetId: string,
  type: string,
  includeDeleted = false,
): QaTcEntry[] {
  return qaTcEntries(doc, type, includeDeleted).filter(
    (entry) => entry.item.get(QaTcKey.Sheet) === sheetId,
  );
}

export function findQaTcItem(
  doc: Y.Doc,
  id: string,
  type: string,
  includeDeleted = false,
): ItemMap | undefined {
  const item = itemsOf(doc).get(id);
  if (!item || qaTcTypeOf(item) !== type) {
    return undefined;
  }
  if (!includeDeleted && !isLive(item)) {
    return undefined;
  }
  return item;
}

export function putQaTcItem(
  doc: Y.Doc,
  id: string,
  fields: Record<string, ItemValue>,
  pos: string,
): void {
  const item = new Y.Map<ItemValue>();
  itemsOf(doc).set(id, item);
  for (const [key, value] of Object.entries(fields)) {
    item.set(key, value);
  }
  item.set(ItemKey.Pos, pos);
}

/** Y.Doc 내용을 기존 TC 내용 모양으로 읽음, 삭제한 항목 제외 */
export function projectQaTc(doc: Y.Doc): QaTcContent {
  const sheets = qaTcEntries(doc, QaTcItemType.sheet).map((sheet) => ({
    id: sheet.id,
    name: qaTcText(sheet.item, QaTcKey.Name),
    columns: orderQaTcColumns(
      qaTcChildren(doc, sheet.id, QaTcItemType.column),
    ).map((column) => projectColumn(column)),
    rows: qaTcChildren(doc, sheet.id, QaTcItemType.row).map((row) => {
      const columns = new Set(
        qaTcChildren(doc, sheet.id, QaTcItemType.column).map(
          (column) => column.id,
        ),
      );
      const cells: Record<string, string> = {};
      for (const [key, value] of row.item.entries()) {
        if (
          key.startsWith(QA_TC_CELL_PREFIX) &&
          typeof value === 'string' &&
          value !== ''
        ) {
          const columnId = key.slice(QA_TC_CELL_PREFIX.length);
          if (columns.has(columnId)) {
            cells[columnId] = value;
          }
        }
      }
      const result = row.item.get(QaTcKey.Result);
      const links = parseJson(qaTcText(row.item, QaTcKey.Links), QaTcRowLinks);
      return {
        id: row.id,
        name: qaTcText(row.item, QaTcKey.Name),
        result: (result ??
          null) as QaTcContent['sheets'][number]['rows'][number]['result'],
        note: qaTcText(row.item, QaTcKey.Note),
        cells,
        ...(links && links.length > 0 ? { links } : {}),
        ...(row.item.get(QaTcKey.Blocker) === true ? { blocker: true } : {}),
      };
    }),
  }));
  return { sheets };
}

function parseJson<T>(
  text: string,
  schema: { safeParse: (value: unknown) => { success: boolean; data?: T } },
): T | undefined {
  if (text === '') {
    return undefined;
  }
  try {
    const parsed = schema.safeParse(JSON.parse(text) as unknown);
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

function projectColumn(
  column: QaTcEntry,
): QaTcContent['sheets'][number]['columns'][number] {
  const type = QaTcColumnTypeName.safeParse(column.item.get(QaTcKey.TypeName));
  const options = parseJson(
    qaTcText(column.item, QaTcKey.Options),
    QaTcOption.array(),
  );
  return {
    id: column.id,
    label: qaTcText(column.item, QaTcKey.Label),
    title: qaTcText(column.item, QaTcKey.Title),
    ...(isQaTcEnvColumn(column.item) ? { kind: QaTcColumnKind.envResult } : {}),
    ...(type.success ? { type: type.data } : {}),
    ...(options && options.length > 0 ? { options } : {}),
  };
}

export function initializeQaTcDoc(doc: Y.Doc, origin?: unknown): void {
  ensureSchemaVersion(doc, origin);
}
