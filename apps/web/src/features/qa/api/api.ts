import { QaCaseList } from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

function qaCasesPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/qa-cases`;
}

export const qaCaseApi = {
  list: (ws: string, projectKey: string) =>
    apiRequest(qaCasesPath(ws, projectKey), QaCaseList),
};
