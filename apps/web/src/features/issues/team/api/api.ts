import { TeamStatus } from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

/** 팀 현황(E03): 팀원마다 진행 중 이슈를 한 번에 받는다 */
export const teamApi = {
  status: (ws: string, projectKey: string) =>
    apiRequest(
      `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/issues/team`,
      TeamStatus,
    ),
};
