import {
  IssueBoardParser,
  IssueLabelListParser,
  IssueSummaryParser,
  type MoveIssueInput,
} from '@/features/issues/board/contract';
import { issuesPath } from '@/features/issues/lib/api-path';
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
      IssueSummaryParser,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  labels: (ws: string, projectKey: string) =>
    apiRequest(`${issuesPath(ws, projectKey)}/labels`, IssueLabelListParser),
};
