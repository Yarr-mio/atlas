import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { devDocApi } from '@/features/dev-docs/api/api';
import { useDevDocTree } from '@/features/dev-docs/hooks/use-dev-docs';
import {
  wikilinkTargets,
  type WikilinkTargets,
} from '@/features/dev-docs/lib/wikilink-targets';
import { wsKeys } from '@/shared/query/keys';

export interface LoadedWikilinkTargets extends WikilinkTargets {
  /** 트리를 읽었다 */
  loaded: boolean;
}

/** 프로젝트의 위키링크 대상: 개발 문서 트리 + 고정 문서의 항목 이름 */
export function useWikilinkTargets(
  ws: string,
  projectKey: string,
): LoadedWikilinkTargets {
  const { data: tree } = useDevDocTree(ws, projectKey);
  const { data: names } = useQuery({
    queryKey: wsKeys.wikilinkNames(ws, projectKey),
    queryFn: () => devDocApi.wikilinkNames(ws, projectKey),
  });
  return useMemo(
    () => ({ ...wikilinkTargets(tree, names), loaded: tree !== undefined }),
    [tree, names],
  );
}
