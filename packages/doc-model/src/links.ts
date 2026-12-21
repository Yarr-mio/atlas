import { DocLink, LinkKind } from '@polaris/schema';
import type * as Y from 'yjs';
import { linksOf } from './structure.ts';

/** 이 문서에서 나가는 링크 하나 */
export interface LinkView extends DocLink {
  readonly id: string;
}

/** 이 문서의 링크(useDocSelector용). 모양이 맞지 않는 것은 뺀다 */
export function selectLinks(doc: Y.Doc): LinkView[] {
  return [...linksOf(doc).entries()].flatMap(([id, link]) => {
    const parsed = DocLink.safeParse(link.toJSON());
    return parsed.success ? [{ id, ...parsed.data }] : [];
  });
}

/** 그 항목에서 나간 추적 연결(TR-1 목록). 겹친 같은 쌍은 하나만, 문서에 들어온 순서대로 */
export function traceLinksFrom(
  links: readonly LinkView[],
  source: string,
): LinkView[] {
  const seen = new Set<string>();
  return links.filter((link) => {
    const pair = `${link.targetDocument}:${link.targetItem}`;
    if (
      link.source !== source ||
      link.kind !== LinkKind.enum.trace ||
      seen.has(pair)
    ) {
      return false;
    }
    seen.add(pair);
    return true;
  });
}

/**
 * 이 화면에서 연결을 바꿀 때마다(로컬 트랜잭션: 명령 · ⌘Z) 부른다. 서버에서 받은 변경에는 부르지 않는다.
 * 돌려준 함수는 듣기를 멈춘다
 */
export function onLocalLinkChange(
  doc: Y.Doc,
  listener: () => void,
): () => void {
  const links = linksOf(doc);
  const observer = (_events: unknown, transaction: Y.Transaction) => {
    if (transaction.local) {
      listener();
    }
  };
  links.observeDeep(observer);
  return () => links.unobserveDeep(observer);
}
