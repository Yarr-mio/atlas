import type { LinkTargetKind } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { qaCreateSourceApi } from '@/features/qa/api/create-sources';

export interface QaTargetSearchInput {
  ws: string;
  projectKey: string;
  q: string;
  kind: LinkTargetKind | null;
  enabled: boolean;
}

/** 만들기 창의 기획 항목 후보 */
export function useQaTargetSearch({
  ws,
  projectKey,
  q,
  kind,
  enabled,
}: QaTargetSearchInput) {
  return useQuery({
    queryKey: ['qa-link-targets', ws, projectKey, kind, q],
    queryFn: () => qaCreateSourceApi.searchTargets(ws, projectKey, q, kind),
    enabled,
  });
}
