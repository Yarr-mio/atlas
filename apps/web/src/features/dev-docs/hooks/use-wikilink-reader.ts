import { useNavigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import type { WikilinkSource } from '@/editors/markdown';
import { useWikilinkTargets } from '@/features/dev-docs/hooks/use-wikilink-targets';
import { type DevDocsParams, devDocLink } from '@/features/dev-docs/lib/links';

/** 개발 문서가 아닌 글(이슈 설명)의 위키링크: 누르면 그 문서를 연다. 트리를 읽기 전에는 undefined */
export function useWikilinkReader({
  ws,
  projectKey,
}: DevDocsParams): WikilinkSource | undefined {
  const { targets, ids, loaded } = useWikilinkTargets(ws, projectKey);
  const navigate = useNavigate();
  return useMemo(() => {
    if (!loaded) {
      return undefined;
    }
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
  }, [targets, ids, loaded, navigate, ws, projectKey]);
}
