import {
  type PostStatusUpdateInput,
  PostStatusUpdateResult,
  StatusUpdateList,
} from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

function updatesPath(ws: string, projectKey: string, number: number): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/issues/${number}/updates`;
}

export const progressApi = {
  list: (ws: string, projectKey: string, number: number) =>
    apiRequest(updatesPath(ws, projectKey, number), StatusUpdateList),
  post: (
    ws: string,
    projectKey: string,
    number: number,
    input: PostStatusUpdateInput,
  ) =>
    apiRequest(updatesPath(ws, projectKey, number), PostStatusUpdateResult, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
