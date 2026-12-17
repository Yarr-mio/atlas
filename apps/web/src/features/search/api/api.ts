import { SearchResult } from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

export const searchApi = {
  search: (ws: string, query: string, projectKey: string | undefined) => {
    const params = new URLSearchParams({ q: query });
    if (projectKey) {
      params.set('project', projectKey);
    }
    return apiRequest(
      `/workspaces/${encodeURIComponent(ws)}/search?${params.toString()}`,
      SearchResult,
    );
  },
};
