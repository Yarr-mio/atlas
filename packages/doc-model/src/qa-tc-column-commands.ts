import {
  QA_TC_OPTION_LIMIT,
  QaTcColumnType,
  qaTcDefaultOptions,
  type QaTcColumnType as QaTcColumnTypeName,
  type QaTcOption,
  type QaTcRowLink,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { QaTcCommandError } from './qa-tc-commands.ts';
import { findQaTcItem, QaTcItemType, QaTcKey } from './qa-tc-structure.ts';

function fail(message: string): never {
  throw new QaTcCommandError('invalid', message);
}

function columnItem(doc: Y.Doc, sheetId: string, columnId: string) {
  const item = findQaTcItem(doc, columnId, QaTcItemType.column);
  if (!item || item.get(QaTcKey.Sheet) !== sheetId) {
    return fail('항목을 찾을 수 없습니다.');
  }
  return item;
}

function rowItem(doc: Y.Doc, sheetId: string, rowId: string) {
  const item = findQaTcItem(doc, rowId, QaTcItemType.row);
  if (!item || item.get(QaTcKey.Sheet) !== sheetId) {
    return fail('항목을 찾을 수 없습니다.');
  }
  return item;
}

/** 열 칸 종류와 기본 선택지 저장 */
export function setQaTcColumnType(
  doc: Y.Doc,
  target: {
    sheetId: string;
    columnId: string;
    columnType: QaTcColumnTypeName;
  },
  origin?: unknown,
): void {
  const item = columnItem(doc, target.sheetId, target.columnId);
  const options = qaTcDefaultOptions(target.columnType);
  doc.transact(() => {
    item.set(QaTcKey.TypeName, target.columnType);
    item.set(
      QaTcKey.Options,
      options.length > 0 ? JSON.stringify(options) : '',
    );
    if (target.columnType === QaTcColumnType.status) {
      item.delete(QaTcKey.Kind);
    }
  }, origin);
}

/** Status, Select 선택지 저장 */
export function setQaTcColumnOptions(
  doc: Y.Doc,
  target: {
    sheetId: string;
    columnId: string;
    options: readonly QaTcOption[];
  },
  origin?: unknown,
): void {
  if (target.options.length > QA_TC_OPTION_LIMIT) {
    fail('선택지는 제한을 넘었습니다.');
  }
  const item = columnItem(doc, target.sheetId, target.columnId);
  doc.transact(
    () => item.set(QaTcKey.Options, JSON.stringify(target.options)),
    origin,
  );
}

/** 행 연결 목록 저장 */
export function setQaTcRowLinks(
  doc: Y.Doc,
  target: {
    sheetId: string;
    rowId: string;
    links: readonly QaTcRowLink[];
  },
  origin?: unknown,
): void {
  const item = rowItem(doc, target.sheetId, target.rowId);
  doc.transact(
    () =>
      item.set(
        QaTcKey.Links,
        target.links.length > 0 ? JSON.stringify(target.links) : '',
      ),
    origin,
  );
}

/** 배포 차단 TC 표시 저장 */
export function setQaTcRowBlocker(
  doc: Y.Doc,
  target: { sheetId: string; rowId: string; blocker: boolean },
  origin?: unknown,
): void {
  const item = rowItem(doc, target.sheetId, target.rowId);
  doc.transact(() => item.set(QaTcKey.Blocker, target.blocker), origin);
}
