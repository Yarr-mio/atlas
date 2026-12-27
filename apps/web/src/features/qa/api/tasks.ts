import { QaTaskList } from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

export const qaTaskApi = {
  list: (ws: string, projectKey: string) =>
    apiRequest(
      `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/qa-tasks`,
      QaTaskList,
    ),
};
