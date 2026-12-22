import {
  type PostStatusUpdateInput,
  PostStatusUpdateResult,
} from '@polaris/schema';
import type { IssueTarget } from '@/features/issues/lib/links';
import { apiRequest } from '@/shared/api-client';

function updatesPath({ ws, projectKey, number }: IssueTarget): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/issues/${number}/updates`;
}

export const progressApi = {
  post: (target: IssueTarget, input: PostStatusUpdateInput) =>
    apiRequest(updatesPath(target), PostStatusUpdateResult, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
