import { useQuery } from '@tanstack/react-query';
import { teamApi } from '@/features/issues/team/api/api';
import { wsKeys } from '@/shared/query/keys';

const TEAM = 'team';

/** 이슈 쿼리 아래에 둬서 SSE issue(이슈 · 진행 기록이 바뀌면 옴)가 다시 불러오게 한다 */
export function useTeamStatus(ws: string, projectKey: string) {
  return useQuery({
    queryKey: [...wsKeys.issues(ws), projectKey, TEAM] as const,
    queryFn: () => teamApi.status(ws, projectKey),
  });
}
