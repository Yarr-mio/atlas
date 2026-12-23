import { LinkTargetList } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import type { IssuesParams } from '@/features/issues/lib/links';
import { apiRequest } from '@/shared/api-client';
import { wsKeys } from '@/shared/query/keys';

const CANDIDATES = 'planning-candidates';

/** 기획 연결 후보(TR-1 link-targets): 검색어가 이름 · 코드에 든 항목. 지운 항목은 서버가 뺀다 */
export function usePlanningCandidates(
  { ws, projectKey }: IssuesParams,
  q: string,
) {
  const query = q.trim();
  return useQuery({
    queryKey: [...wsKeys.issues(ws), projectKey, CANDIDATES, query] as const,
    queryFn: () => {
      const search =
        query === '' ? '' : `?${new URLSearchParams({ q: query })}`;
      return apiRequest(
        `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/link-targets${search}`,
        LinkTargetList,
      );
    },
  });
}
