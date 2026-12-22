import { IssueBoard, IssueDetail, type MoveIssueInput } from '@polaris/schema';
import { issuesPath } from '@/features/issues/lib/api-path';
import { apiRequest } from '@/shared/api-client';

/** 보드(E01): 상태별 열(rank 순) · 옮기기. 라벨은 hooks/use-issues의 useLabels */
export const boardApi = {
  board: (ws: string, projectKey: string, query: string) =>
    apiRequest(
      `${issuesPath(ws, projectKey)}/board${query ? `?${query}` : ''}`,
      IssueBoard,
    ),
  move: (
    ws: string,
    projectKey: string,
    issueNumber: number,
    input: MoveIssueInput,
  ) =>
    apiRequest(
      `${issuesPath(ws, projectKey)}/${issueNumber}/move`,
      IssueDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
};
