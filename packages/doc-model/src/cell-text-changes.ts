import type * as Y from 'yjs';
import { type ItemMap, itemsOf, textAt } from './structure.ts';

const NO_TEXT = '';

/** 글 칸 하나의 변경 */
export interface CellTextChange {
  readonly itemId: string;
  readonly key: string;
  readonly before: string;
  readonly after: string;
}

const textOf = (value: unknown): string =>
  typeof value === 'string' ? value : NO_TEXT;

/** 새로 더한 항목의 칸은 모두 빈 글에서 바뀐 것으로 본다 */
function addedItem(itemId: string, item: ItemMap): CellTextChange[] {
  return [...item.keys()].map((key) => ({
    itemId,
    key,
    before: NO_TEXT,
    after: textAt(item, key),
  }));
}

function changesIn(
  items: Y.Map<ItemMap>,
  event: Y.YEvent<Y.AbstractType<unknown>>,
): CellTextChange[] {
  const { changes, path } = event;
  if (path.length === 0) {
    return [...changes.keys.keys()].flatMap((id) => {
      const item = items.get(id);
      return item ? addedItem(id, item) : [];
    });
  }
  const itemId = String(path[0]);
  const item = path.length === 1 ? items.get(itemId) : undefined;
  return item
    ? [...changes.keys].map(([key, { oldValue }]) => ({
        itemId,
        key,
        before: textOf(oldValue),
        after: textAt(item, key),
      }))
    : [];
}

/**
 * 항목이 바뀔 때마다 부른다. origin으로 쓴 변경이면 바뀐 글 칸을, 그 밖(팀원 · ⌘Z)이면 빈 목록을 넘긴다.
 * 돌려준 함수는 듣기를 멈춘다
 */
export function onCellTextChange(
  doc: Y.Doc,
  origin: unknown,
  listener: (mine: readonly CellTextChange[]) => void,
): () => void {
  const items = itemsOf(doc);
  const observer = (
    events: Y.YEvent<Y.AbstractType<unknown>>[],
    transaction: Y.Transaction,
  ) =>
    listener(
      transaction.origin === origin
        ? events
            .flatMap((event) => changesIn(items, event))
            .filter(({ before, after }) => before !== after)
        : [],
    );
  items.observeDeep(observer);
  return () => items.unobserveDeep(observer);
}
