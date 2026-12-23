import { devDocIdOf, selectLinks, traceLinksFrom } from '@polaris/doc-model';
import { useMemo } from 'react';
import type * as Y from 'yjs';
import type { DevLinksValue } from '@/editors/links/dev/hooks/dev-links-context';
import { useDevDocOptions } from '@/editors/links/dev/hooks/use-dev-doc-options';
import {
  type DevAssign,
  useDevLinkList,
} from '@/editors/links/dev/hooks/use-dev-link-list';
import { devDocRows } from '@/editors/links/dev/lib/dev-doc-rows';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { useDocSelector } from '@/shared/collab';

/**
 * 문서 한 장의 개발 연결. 무엇을 이었는지는 Y.Doc에서 바로 읽고(⌘Z가 곧바로 보인다), 담당과 지운 문서의 제목은 서버
 * 투영본에서, 살아 있는 문서의 제목 · 상태는 개발 문서 트리에서 읽는다. 이은 문서가 없으면 트리는 받지 않는다
 */
export function useDevLinksValue(
  doc: Y.Doc,
  scope: LinkScope,
  assign: DevAssign['assign'],
): DevLinksValue {
  const links = useDocSelector(doc, selectLinks);
  const devLinks = useMemo(
    () => links.filter((link) => devDocIdOf(link) !== null),
    [links],
  );
  const { data: list } = useDevLinkList(scope);
  const options = useDevDocOptions(scope, devLinks.length > 0);
  return useMemo(() => {
    const items = new Map(list?.items.map((item) => [item.itemKey, item]));
    const live = options && new Map(options.map((doc) => [doc.id, doc]));
    return {
      scope,
      itemOf: (itemKey) => {
        const item = items.get(itemKey);
        return {
          assignee: list && (item?.assignee ?? null),
          docs: devDocRows(traceLinksFrom(devLinks, itemKey), {
            live,
            projected: list && (item?.devDocs ?? []),
          }),
          assign: (assignee) => assign(itemKey, assignee),
        };
      },
    };
  }, [scope, list, options, devLinks, assign]);
}
