import { IssueTimeline } from '@polaris/schema';
import { issuesPath } from '@/features/issues/api/api';
import type { IssueTarget } from '@/features/issues/lib/links';
import { apiRequest } from '@/shared/api-client';

/** `.../issues/:number` */
export function issuePath({ ws, projectKey, number }: IssueTarget): string {
  return `${issuesPath(ws, projectKey)}/issues/${number}`;
}

export const timelineApi = {
  list: (target: IssueTarget) =>
    apiRequest(`${issuePath(target)}/timeline`, IssueTimeline),
};
