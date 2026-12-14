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

/** 항목 공통 속성 키. 명령만 쓴다 */
export const ItemKey = {
  Pos: 'pos',
  Deleted: 'deleted',
} as const;

/** 항목 칸 값. 중첩 구조는 문서 타입별 편집기 웨이브에서 넓힌다 */
export type ItemValue = string | number | boolean | null;
export type ItemFields = Readonly<Record<string, ItemValue>>;

/** 항목 하나 = Y.Map<칸, 값>. 칸 단위로 동시 수정이 합쳐진다 */
export type ItemMap = Y.Map<ItemValue>;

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
