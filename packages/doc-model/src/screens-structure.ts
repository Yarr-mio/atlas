import {
  SCREEN_CONTAINER_TYPES,
  SCREEN_NODE_DESIGN_KEYS,
  ScreenNodeDesign,
  ScreenNodeType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { itemsOf, ItemKey, type ItemMap } from './structure.ts';

/** 화면 설계 노드 칸 이름(@polaris/schema Screen*Item과 같다). 위치 · 크기는 ItemKey(canvas.ts) */
export const ScreenKey = {
  Type: 'type',
  Name: 'name',
  Parent: 'parent',
  ScreenId: 'screenId',
  ScreenPath: 'screenPath',
  Start: 'start',
  Points: 'points',
  Text: 'text',
  Asset: 'asset',
  ClickAction: 'clickAction',
  ClickTarget: 'clickTarget',
} as const;

/** 노드 왼쪽 위 기준 점(캔버스 px) */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** 저장된 노드 하나. 지운 노드도 담는다(하위를 찾거나 지운 부모를 건너려고) */
export interface ScreenNodeRecord {
  readonly id: string;
  readonly pos: string;
  readonly type: ScreenNodeType;
  readonly parent: string | null;
  readonly live: boolean;
  readonly item: ItemMap;
}

/** 쓰는 자리 · 크기 · 점 정밀도(소수 둘째 자리) */
const SCREEN_DECIMALS = 100;
const POINT_SEPARATOR = ' ';
const AXIS_SEPARATOR = ',';

/** 문서에 쓸 자리 · 크기 · 점 값을 소수 둘째 자리로(배율 · 빼기 오차가 긴 소수로 남지 않게). -0은 0으로 */
export const roundScreenValue = (value: number) =>
  Math.round(value * SCREEN_DECIMALS) / SCREEN_DECIMALS || 0;

/** 점 목록 → 저장 문자열 "x,y x,y"(소수 둘째 자리까지) */
export function formatScreenPoints(points: readonly ScreenPoint[]): string {
  return points
    .map(
      (point) =>
        `${roundScreenValue(point.x)}${AXIS_SEPARATOR}${roundScreenValue(point.y)}`,
    )
    .join(POINT_SEPARATOR);
}

/** 저장 문자열 → 점 목록. 숫자가 아닌 점은 뺀다 */
export function parseScreenPoints(value: unknown): ScreenPoint[] {
  if (typeof value !== 'string') {
    return [];
  }
  return value.split(POINT_SEPARATOR).flatMap((pair) => {
    const [x, y] = pair.split(AXIS_SEPARATOR).map(Number);
    return x !== undefined && y !== undefined && isFinite(x) && isFinite(y)
      ? [{ x, y }]
      : [];
  });
}

export function textAt(item: ItemMap, key: string): string {
  const value = item.get(key);
  return typeof value === 'string' ? value : '';
}

export function numberAt(item: ItemMap, key: string): number {
  const value = item.get(key);
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function typeOf(item: ItemMap): ScreenNodeType | undefined {
  const type = ScreenNodeType.safeParse(item.get(ScreenKey.Type));
  return type.success ? type.data : undefined;
}

/** 모든 노드(지운 것 포함) id → 기록 */
export function screenNodeRecords(doc: Y.Doc): Map<string, ScreenNodeRecord> {
  const records = new Map<string, ScreenNodeRecord>();
  for (const [id, item] of itemsOf(doc).entries()) {
    const type = typeOf(item);
    if (type) {
      const parent = item.get(ScreenKey.Parent);
      records.set(id, {
        id,
        pos: textAt(item, ItemKey.Pos),
        type,
        parent: typeof parent === 'string' ? parent : null,
        live: item.get(ItemKey.Deleted) !== true,
        item,
      });
    }
  }
  return records;
}

/** pos 순, 같은 pos(동시 삽입)는 id 순 */
export function byPos(a: ScreenNodeRecord, b: ScreenNodeRecord): number {
  if (a.pos !== b.pos) {
    return a.pos < b.pos ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function liveScreenNode(doc: Y.Doc, id: string): ItemMap | undefined {
  const item = itemsOf(doc).get(id);
  return item && typeOf(item) && item.get(ItemKey.Deleted) !== true
    ? item
    : undefined;
}

/** 디자인 속성: 칸마다 검사해 맞는 값만 */
export function screenDesignOf(item: ItemMap): ScreenNodeDesign {
  return Object.fromEntries(
    SCREEN_NODE_DESIGN_KEYS.flatMap((key) => {
      const value = item.get(key);
      return value !== undefined &&
        ScreenNodeDesign.shape[key].safeParse(value).success
        ? [[key, value]]
        : [];
    }),
  );
}

/** 그 자리에 자식을 둘 수 있는지: 최상위(null)거나 살아 있는 프레임 · 그룹 */
export function canContainScreenNodes(
  doc: Y.Doc,
  parent: string | null,
): boolean {
  if (parent === null) {
    return true;
  }
  const type = ScreenNodeType.safeParse(
    liveScreenNode(doc, parent)?.get(ScreenKey.Type),
  );
  return type.success && SCREEN_CONTAINER_TYPES.has(type.data);
}
