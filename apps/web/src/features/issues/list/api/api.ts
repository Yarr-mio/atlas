import { IssueList } from '@polaris/schema';
import { issuesPath } from '@/features/issues/lib/api-path';
import { apiRequest } from '@/shared/api-client';

/** 목록(E02): 필터 · 정렬 · 커서 */
export const listApi = {
  list: (ws: string, projectKey: string, query: string) =>
    apiRequest(
      `${issuesPath(ws, projectKey)}${query ? `?${query}` : ''}`,
      IssueList,
    ),
};
