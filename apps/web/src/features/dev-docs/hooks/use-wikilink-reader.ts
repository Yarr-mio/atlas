import { useNavigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import type { WikilinkSource } from '@/editors/markdown';
import { useDevDocTree } from '@/features/dev-docs/hooks/use-dev-docs';
import { type DevDocsParams, devDocLink } from '@/features/dev-docs/lib/links';
import { wikilinkTargets } from '@/features/dev-docs/lib/wikilink-targets';

/** 개발 문서가 아닌 글(이슈 설명)의 위키링크: 누르면 그 문서를 연다. 트리를 읽기 전에는 undefined */
export function useWikilinkReader({
  ws,
  projectKey,
}: DevDocsParams): WikilinkSource | undefined {
  const { data: tree } = useDevDocTree(ws, projectKey);
  const navigate = useNavigate();
  return useMemo(() => {
    if (tree === undefined) {
      return undefined;
    }
    const { targets, ids } = wikilinkTargets(tree);
    return {
      targets,
      current: null,
      open: (target, heading) => {
        const id = ids.get(target);
        if (id !== undefined) {
          void navigate({
            ...devDocLink({ ws, projectKey }, id),
            search: heading === null ? {} : { heading },
          });
        }
      },
    };
  }, [tree, navigate, ws, projectKey]);
}
