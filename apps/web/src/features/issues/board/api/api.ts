import {
  IssueBoardParser,
  IssueDetailParser,
  LabelListParser,
  type MoveIssueInput,
} from '@/features/issues/board/contract';
import { issuesPath, projectApiPath } from '@/features/issues/lib/api-path';
import { apiRequest } from '@/shared/api-client';

/** 보드(E01): 상태별 열(rank 순) · 옮기기 · 라벨 */
export const boardApi = {
  board: (ws: string, projectKey: string, query: string) =>
    apiRequest(
      `${issuesPath(ws, projectKey)}/board${query ? `?${query}` : ''}`,
      IssueBoardParser,
    ),
  move: (
    ws: string,
    projectKey: string,
    issueNumber: number,
    input: MoveIssueInput,
  ) =>
    apiRequest(
      `${issuesPath(ws, projectKey)}/${issueNumber}/move`,
      IssueDetailParser,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  labels: (ws: string, projectKey: string) =>
    apiRequest(`${projectApiPath(ws, projectKey)}/labels`, LabelListParser),
};
