import type * as Y from 'yjs';
import { liveItem } from './commands.ts';
import { selectItems } from './selectors.ts';
import { itemsOf, ItemKey, type ItemMap } from './structure.ts';

/** 캔버스 노드의 위치 · 크기(캔버스 좌표 px). 크기가 없으면 화면이 내용을 재어 그린다 */
export interface CanvasRect {
  readonly x: number;
  readonly y: number;
  readonly width?: number;
  readonly height?: number;
}

export interface CanvasNodeView extends CanvasRect {
  readonly id: string;
}

const RECT_KEYS = {
  x: ItemKey.X,
  y: ItemKey.Y,
  width: ItemKey.Width,
  height: ItemKey.Height,
} as const satisfies Record<keyof CanvasRect, string>;

function numberAt(item: ItemMap, key: string): number | undefined {
  const value = item.get(key);
  return typeof value === 'number' ? value : undefined;
}

function rectOf(id: string, item: ItemMap): CanvasNodeView | undefined {
  const x = numberAt(item, ItemKey.X);
  const y = numberAt(item, ItemKey.Y);
  if (x === undefined || y === undefined) {
    return undefined;
  }
  const width = numberAt(item, ItemKey.Width);
  const height = numberAt(item, ItemKey.Height);
  return {
    id,
    x,
    y,
    ...(width === undefined ? {} : { width }),
    ...(height === undefined ? {} : { height }),
  };
}

/** 위치가 있는 항목 = 캔버스 노드. 항목 순서(pos)가 그리는 순서다 */
export function selectCanvasNodes(doc: Y.Doc): CanvasNodeView[] {
  const items = itemsOf(doc);
  return selectItems(doc).flatMap(({ id }) => {
    const item = items.get(id);
    const view = item ? rectOf(id, item) : undefined;
    return view ? [view] : [];
  });
}

/**
 * 노드 위치 · 크기를 고친다. 넘긴 값만 바꾸므로 동시에 다른 칸을 고친 편집과 합쳐진다.
 * 새 노드는 insertItem과 같은 트랜잭션에서 부르면 실행 취소 한 번에 묶인다. 없거나 삭제된 항목이면 false
 */
export function setCanvasRect(
  doc: Y.Doc,
  id: string,
  rect: Partial<CanvasRect>,
  origin?: unknown,
): boolean {
  const entries = Object.entries(rect).filter(
    (entry): entry is [keyof CanvasRect, number] => entry[1] !== undefined,
  );
  const invalid = entries.find(([, value]) => !Number.isFinite(value));
  if (invalid) {
    throw new Error(`캔버스 ${invalid[0]} 값이 숫자가 아니다`);
  }
  const item = liveItem(doc, id);
  if (!item) {
    return false;
  }
  doc.transact(() => {
    for (const [key, value] of entries) {
      item.set(RECT_KEYS[key], value);
    }
  }, origin);
  return true;
}
