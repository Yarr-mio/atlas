import { generateKeyBetween } from 'fractional-indexing';
import * as Y from 'yjs';
import {
  itemsOf,
  ItemKey,
  type ItemFields,
  type ItemMap,
  type ItemValue,
} from './structure.ts';
import { selectItems } from './selectors.ts';

/** 넣을 자리. after가 없으면 맨 뒤, null이면 맨 앞 */
export interface ItemPlacement {
  after?: string | null;
}

export interface InsertItemInput extends ItemPlacement {
  /** 클라이언트가 만든 UUID(S-5) */
  id: string;
  fields: ItemFields;
}

const RESERVED_KEYS: ReadonlySet<string> = new Set(Object.values(ItemKey));

function assertNoReserved(fields: ItemFields): void {
  const reserved = Object.keys(fields).find((key) => RESERVED_KEYS.has(key));
  if (reserved !== undefined) {
    throw new Error(`'${reserved}'는 명령이 관리하는 칸이다`);
  }
}

/** after 항목 바로 뒤의 pos. 자기 자신은 빼고 계산한다(이동) */
function posAfter(doc: Y.Doc, placement: ItemPlacement, self?: string): string {
  const items = selectItems(doc).filter((item) => item.id !== self);
  if (placement.after === undefined) {
    return generateKeyBetween(items.at(-1)?.pos ?? null, null);
  }
  const index =
    placement.after === null
      ? -1
      : items.findIndex((item) => item.id === placement.after);
  const before = index >= 0 ? items[index]?.pos : null;
  return generateKeyBetween(before ?? null, items[index + 1]?.pos ?? null);
}

function liveItem(doc: Y.Doc, id: string): ItemMap | undefined {
  const item = itemsOf(doc).get(id);
  return item && item.get(ItemKey.Deleted) !== true ? item : undefined;
}

function setFields(item: ItemMap, fields: ItemFields): void {
  for (const [key, value] of Object.entries(fields)) {
    item.set(key, value);
  }
}

export function insertItem(
  doc: Y.Doc,
  input: InsertItemInput,
  origin?: unknown,
): void {
  assertNoReserved(input.fields);
  doc.transact(() => {
    const item = new Y.Map<ItemValue>();
    itemsOf(doc).set(input.id, item);
    setFields(item, input.fields);
    item.set(ItemKey.Pos, posAfter(doc, input, input.id));
  }, origin);
}

/** 칸 단위로 고친다. 없거나 삭제된 항목이면 false */
export function updateItem(
  doc: Y.Doc,
  id: string,
  fields: ItemFields,
  origin?: unknown,
): boolean {
  assertNoReserved(fields);
  const item = liveItem(doc, id);
  if (!item) {
    return false;
  }
  doc.transact(() => setFields(item, fields), origin);
  return true;
}

/** pos만 바꾼다(삭제+삽입 이동은 동시 이동에서 id를 중복시킨다, S-5) */
export function moveItem(
  doc: Y.Doc,
  id: string,
  placement: ItemPlacement,
  origin?: unknown,
): boolean {
  const item = liveItem(doc, id);
  if (!item) {
    return false;
  }
  doc.transact(
    () => item.set(ItemKey.Pos, posAfter(doc, placement, id)),
    origin,
  );
  return true;
}

/** 소프트 삭제(S-5). 동시 수정과 실행 취소가 살아남는다 */
export function deleteItem(doc: Y.Doc, id: string, origin?: unknown): boolean {
  const item = liveItem(doc, id);
  if (!item) {
    return false;
  }
  doc.transact(() => item.set(ItemKey.Deleted, true), origin);
  return true;
}
