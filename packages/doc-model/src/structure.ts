import { DOC_SCHEMA_VERSION } from '@polaris/schema';
import * as Y from 'yjs';

/** 최상위 공유 타입 이름(저장 S-5) */
export const DocShare = {
  Meta: 'meta',
  Items: 'items',
  Links: 'links',
} as const;

/** meta 안 구조 버전 키 */
export const SCHEMA_VERSION_KEY = 'schemaVersion';

/** 항목 공통 속성 키. 명령만 쓴다. 내용이 아니라서 content_hash · 비교에서 빠진다 */
export const ItemKey = {
  Pos: 'pos',
  Deleted: 'deleted',
  /** 캔버스 배치(캔버스 문서의 노드만). canvas.ts 명령이 쓴다 */
  X: 'x',
  Y: 'y',
  Width: 'width',
  Height: 'height',
} as const;

/** 명령이 관리하는 칸. 편집기가 넘기는 fields에 들어갈 수 없다 */
export const MANAGED_ITEM_KEYS: ReadonlySet<string> = new Set(
  Object.values(ItemKey),
);

/** 항목 칸 값. 중첩 구조는 문서 타입별 편집기 웨이브에서 넓힌다 */
export type ItemValue = string | number | boolean | null;
export type ItemFields = Readonly<Record<string, ItemValue>>;

/** 항목 하나 = Y.Map<칸, 값>. 칸 단위로 동시 수정이 합쳐진다 */
export type ItemMap = Y.Map<ItemValue>;

/** 칸에 든 값: 평범한 값, 또는 정책 셀 칸의 블록 본문(POL-21) */
export type StoredValue = ItemValue | Y.XmlFragment;

/** 글 칸 값. 없거나 글이 아니면 빈 글 */
export function textAt(item: ItemMap, key: string): string {
  const value = item.get(key);
  return typeof value === 'string' ? value : '';
}

/** 숫자 칸 값. 없거나 유한한 숫자가 아니면 fallback */
export function numberAt(item: ItemMap, key: string): number | undefined;
export function numberAt(item: ItemMap, key: string, fallback: number): number;
export function numberAt(
  item: ItemMap,
  key: string,
  fallback?: number,
): number | undefined {
  const value = item.get(key);
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** 지우지 않은(휴지통 표시가 없는) 항목인지 */
export function isLive(item: ItemMap): boolean {
  return item.get(ItemKey.Deleted) !== true;
}

/** 순서를 매길 항목 기록 */
export interface Positioned {
  readonly id: string;
  readonly pos: string;
}

/** pos 순, 같은 pos(동시 삽입)는 id 순 */
export function byPos(a: Positioned, b: Positioned): number {
  if (a.pos !== b.pos) {
    return a.pos < b.pos ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** 블록 본문 칸까지 읽고 쓰는 항목. 명령 입력(ItemFields)은 평범한 값만 받으므로 셀 명령 · JSON 변환만 쓴다 */
export function storedItem(item: ItemMap): Y.Map<StoredValue> {
  return item as unknown as Y.Map<StoredValue>;
}

export function metaOf(doc: Y.Doc): Y.Map<unknown> {
  return doc.getMap(DocShare.Meta);
}

/** 항목 = Y.Map<id, 항목>. 순서는 항목 속성 pos(S-5) */
export function itemsOf(doc: Y.Doc): Y.Map<ItemMap> {
  return doc.getMap(DocShare.Items);
}

/** 문서에서 출발하는 링크 = Y.Map<링크 id, 링크>(ADR-003) */
export type LinkMap = Y.Map<ItemValue>;

export function linksOf(doc: Y.Doc): Y.Map<LinkMap> {
  return doc.getMap(DocShare.Links);
}

/** 서버가 불러올 때 부른다. 구조 버전이 없으면(새 문서) 지금 버전을 적는다 */
export function ensureSchemaVersion(doc: Y.Doc, origin?: unknown): void {
  const meta = metaOf(doc);
  if (meta.get(SCHEMA_VERSION_KEY) !== undefined) {
    return;
  }
  doc.transact(() => meta.set(SCHEMA_VERSION_KEY, DOC_SCHEMA_VERSION), origin);
}
