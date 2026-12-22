import {
  QaTcColumnKind,
  QaTcColumnType,
  qaTcDefaultOptions,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  isQaTcEnvColumn,
  qaTcChildren,
  qaTcEntries,
  QaTcItemType,
  QaTcKey,
} from './qa-tc-structure.ts';
import type { ItemMap } from './structure.ts';

function needsType(item: ItemMap): boolean {
  return typeof item.get(QaTcKey.TypeName) !== 'string';
}

/** 기존 열에 칸 종류가 없으면 텍스트 또는 Status로 채움 */
export function upgradeQaTcDoc(doc: Y.Doc, origin?: unknown): boolean {
  let changed = false;
  doc.transact(() => {
    for (const sheet of qaTcEntries(doc, QaTcItemType.sheet)) {
      for (const column of qaTcChildren(doc, sheet.id, QaTcItemType.column)) {
        if (!needsType(column.item)) {
          continue;
        }
        const env = isQaTcEnvColumn(column.item);
        const type = env ? QaTcColumnType.status : QaTcColumnType.text;
        column.item.set(QaTcKey.TypeName, type);
        const options = qaTcDefaultOptions(type);
        if (options.length > 0) {
          column.item.set(QaTcKey.Options, JSON.stringify(options));
        }
        changed = true;
      }
    }
  }, origin);
  return changed;
}

export function qaTcColumnTypeOf(column: {
  kind?: string;
  type?: string;
}): string {
  if (column.type) {
    return column.type;
  }
  return column.kind === QaTcColumnKind.envResult
    ? QaTcColumnType.status
    : QaTcColumnType.text;
}
