import { type DocLink, LinkKind } from '@polaris/schema';
import * as Y from 'yjs';
import { type LinkView, selectLinks } from './links.ts';
import { isLive, itemsOf, type ItemValue, linksOf } from './structure.ts';

export interface AddLinkInput extends Omit<DocLink, 'acknowledgedHash'> {
  /** 클라이언트가 만든 UUID */
  id: string;
}

const ACKNOWLEDGED_HASH: keyof DocLink = 'acknowledgedHash';

/** 출발 문서 Y.Doc에 링크를 더한다(ADR-003). 실행 취소 · 공동 편집과 같은 경로로 합쳐진다 */
export function addLink(
  doc: Y.Doc,
  input: AddLinkInput,
  origin?: unknown,
): void {
  const { id, ...fields } = input;
  doc.transact(() => {
    const link = new Y.Map<ItemValue>();
    linksOf(doc).set(id, link);
    for (const [key, value] of Object.entries(fields)) {
      link.set(key, value);
    }
  }, origin);
}

/** 링크는 칸 하나짜리 관계라 지운다. 실행 취소로 되살아난다 */
export function removeLink(doc: Y.Doc, id: string, origin?: unknown): boolean {
  const links = linksOf(doc);
  if (!links.has(id)) {
    return false;
  }
  doc.transact(() => links.delete(id), origin);
  return true;
}

/** 재검토 확인(S-3): 지금 대상 content_hash를 확인값으로 적는다 */
export function acknowledgeLink(
  doc: Y.Doc,
  id: string,
  contentHash: string,
  origin?: unknown,
): boolean {
  const link = linksOf(doc).get(id);
  if (!link) {
    return false;
  }
  doc.transact(() => link.set(ACKNOWLEDGED_HASH, contentHash), origin);
  return true;
}

/** 출발 항목 → 대상 문서 항목 한 쌍(TR-1). 대상은 같은 문서일 수도 있다 */
export interface TraceLinkInput {
  readonly source: string;
  readonly targetDocument: string;
  readonly targetItem: string;
}

/** 같은 (출발, 대상) 쌍인지 */
export const isSamePair = (link: LinkView, input: TraceLinkInput) =>
  link.source === input.source &&
  link.targetDocument === input.targetDocument &&
  link.targetItem === input.targetItem;

/** 연결을 달 수 있는 항목인지: 문서에 있고 지우지 않았다 */
export function isLinkable(doc: Y.Doc, itemId: string): boolean {
  const item = itemsOf(doc).get(itemId);
  return item !== undefined && isLive(item);
}

/**
 * 항목에서 다른 항목으로 단순 추적 연결을 단다(TR-1 · TR-1a). 이미 같은 쌍이 있으면 더하지 않는다. 순환(A→B→A)은
 * 막지 않는다. 그래도 두 사람이 동시에 달면 둘이 남을 수 있어, 읽는 쪽은 쌍으로 보고 해제는 쌍을 모두 지운다
 */
export function linkItems(
  doc: Y.Doc,
  input: TraceLinkInput,
  origin?: unknown,
): boolean {
  if (selectLinks(doc).some((link) => isSamePair(link, input))) {
    return false;
  }
  addLink(
    doc,
    { id: crypto.randomUUID(), kind: LinkKind.enum.trace, ...input },
    origin,
  );
  return true;
}

/** 그 쌍의 연결을 모두 지운다(동시 편집으로 생긴 겹친 연결 포함). 한 트랜잭션이라 ⌘Z 한 번에 돌아온다. 지운 수 */
export function unlinkItems(
  doc: Y.Doc,
  input: TraceLinkInput,
  origin?: unknown,
): number {
  const matches = selectLinks(doc).filter((link) => isSamePair(link, input));
  if (matches.length > 0) {
    doc.transact(() => {
      for (const link of matches) {
        linksOf(doc).delete(link.id);
      }
    }, origin);
  }
  return matches.length;
}
