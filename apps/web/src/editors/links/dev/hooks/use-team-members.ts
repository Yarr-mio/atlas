import { useQuery } from '@tanstack/react-query';
import { devLinkApi } from '@/editors/links/dev/api/dev-link-api';
import { wsKeys } from '@/shared/query/keys';

/** 팀원 목록. 팀 설정과 같은 키라 SSE membership이 무효화한다 */
export function useTeamMembers(ws: string) {
  return useQuery({
    queryKey: wsKeys.members(ws),
    queryFn: () => devLinkApi.members(ws),
  });
}
