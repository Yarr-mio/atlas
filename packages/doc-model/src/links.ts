import { DocLink } from '@polaris/schema';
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
