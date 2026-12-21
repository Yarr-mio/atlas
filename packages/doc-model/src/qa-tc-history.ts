import type * as Y from 'yjs';
import {
  QA_TC_CELL_PREFIX,
  qaTcTypeOf,
  QaTcItemType,
  QaTcKey,
} from './qa-tc-structure.ts';
import { ItemKey, itemsOf, type ItemMap } from './structure.ts';

export type QaTcHistoryValue = string | number | boolean | null;

export const QaTcHistoryTarget = {
  sheet: 'sheet',
  column: 'column',
  row: 'row',
  cell: 'cell',
} as const;

export interface QaTcHistoryEntry {
  sheetId: string | null;
  rowId: string | null;
  columnId: string | null;
  target: 'sheet' | 'column' | 'row' | 'cell';
  field: string | null;
  changeType: 'add' | 'edit' | 'delete' | 'restore';
  beforeValue: QaTcHistoryValue;
  afterValue: QaTcHistoryValue;
}

interface Snapshot {
  type: string;
  sheetId: string | null;
  deleted: boolean;
  fields: Record<string, QaTcHistoryValue>;
}

function valueOf(value: unknown): QaTcHistoryValue {
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    value === null
  ) {
    return value;
  }
  return null;
}

function snapshotOf(id: string, item: ItemMap): Snapshot {
  const type = String(qaTcTypeOf(item));
  const fields: Record<string, QaTcHistoryValue> = {};
  for (const [key, value] of item.entries()) {
    if (
      key !== ItemKey.Pos &&
      key !== ItemKey.Deleted &&
      key !== QaTcKey.Type &&
      key !== QaTcKey.Sheet
    ) {
      fields[key] = valueOf(value);
    }
  }
  return {
    type,
    sheetId:
      type === QaTcItemType.sheet ? id : String(item.get(QaTcKey.Sheet) ?? ''),
    deleted: item.get(ItemKey.Deleted) === true,
    fields,
  };
}

export function snapshotQaTc(doc: Y.Doc): Map<string, Snapshot> {
  const snapshot = new Map<string, Snapshot>();
  for (const [id, item] of itemsOf(doc).entries()) {
    snapshot.set(id, snapshotOf(id, item));
  }
  return snapshot;
}

function targetOf(
  type: string,
  field: string | null,
): QaTcHistoryEntry['target'] {
  if (field?.startsWith(QA_TC_CELL_PREFIX)) {
    return 'cell';
  }
  if (type === QaTcItemType.sheet) {
    return 'sheet';
  }
  if (type === QaTcItemType.column) {
    return 'column';
  }
  return 'row';
}

function locate(
  id: string,
  snapshot: Snapshot,
  field: string | null,
): Pick<
  QaTcHistoryEntry,
  'sheetId' | 'rowId' | 'columnId' | 'target' | 'field'
> {
  const target = targetOf(snapshot.type, field);
  return {
    sheetId: snapshot.sheetId,
    rowId: snapshot.type === QaTcItemType.row ? id : null,
    columnId:
      target === QaTcHistoryTarget.cell
        ? (field ?? '').slice(QA_TC_CELL_PREFIX.length)
        : snapshot.type === QaTcItemType.column
          ? id
          : null,
    target,
    field: target === QaTcHistoryTarget.cell ? 'value' : field,
  };
}

function itemSummary(snapshot: Snapshot): string {
  return JSON.stringify(snapshot.fields);
}

function lifecycle(
  id: string,
  before: Snapshot | undefined,
  after: Snapshot,
): QaTcHistoryEntry | undefined {
  if (!before) {
    return {
      ...locate(id, after, null),
      changeType: 'add',
      beforeValue: null,
      afterValue: itemSummary(after),
    };
  }
  if (before.deleted !== after.deleted) {
    return {
      ...locate(id, after, null),
      changeType: after.deleted ? 'delete' : 'restore',
      beforeValue: itemSummary(before),
      afterValue: itemSummary(after),
    };
  }
  return undefined;
}

/** 두 Y.Doc 상태 사이의 도메인 변경 목록 */
export function diffQaTc(before: Y.Doc, after: Y.Doc): QaTcHistoryEntry[] {
  const previous = snapshotQaTc(before);
  const current = snapshotQaTc(after);
  const entries: QaTcHistoryEntry[] = [];
  for (const [id, snapshot] of current) {
    const old = previous.get(id);
    const change = lifecycle(id, old, snapshot);
    if (change) {
      entries.push(change);
      if (!old) {
        continue;
      }
    }
    if (!old) {
      continue;
    }
    const fields = new Set([
      ...Object.keys(old.fields),
      ...Object.keys(snapshot.fields),
    ]);
    for (const field of fields) {
      const beforeValue = old.fields[field] ?? null;
      const afterValue = snapshot.fields[field] ?? null;
      if (beforeValue !== afterValue) {
        entries.push({
          ...locate(id, snapshot, field),
          changeType: 'edit',
          beforeValue,
          afterValue,
        });
      }
    }
  }
  return entries;
}
