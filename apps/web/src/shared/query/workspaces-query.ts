import { WorkspaceList } from '@polaris/schema';
import { queryOptions } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api-client';
import { meKeys } from '@/shared/query/keys';

/** 내가 속한 팀(/workspaces). 앱 틀과 개인 설정이 같은 캐시를 쓴다. 얼마나 오래 믿을지(staleTime)는 부르는 쪽이 정한다 */
export const workspacesQuery = queryOptions({
  queryKey: meKeys.workspaces,
  queryFn: async () => (await apiRequest('/workspaces', WorkspaceList)).items,
});
