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
