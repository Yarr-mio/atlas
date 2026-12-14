import type { DocLink } from '@polaris/schema';
import * as Y from 'yjs';
import { type ItemValue, linksOf } from './structure.ts';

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
