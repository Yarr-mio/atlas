import {
  type CreateIssueInput,
  IssueDetail,
  IssueList,
  LabelList,
} from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

export function issuesPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}`;
}

/** 상위 이슈 고르기에 쓰는 목록 크기(최근 것부터) */
const PARENT_OPTION_LIMIT = 200;

export const issueApi = {
  create: (ws: string, projectKey: string, input: CreateIssueInput) =>
    apiRequest(`${issuesPath(ws, projectKey)}/issues`, IssueDetail, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  get: (ws: string, projectKey: string, number: number) =>
    apiRequest(`${issuesPath(ws, projectKey)}/issues/${number}`, IssueDetail),
  /** 상위가 없는 이슈(하위 이슈는 1단계까지라 상위 후보가 된다). 상위가 휴지통에 있는 하위도 서버가 뺀다 */
  parentOptions: (ws: string, projectKey: string) =>
    apiRequest(
      `${issuesPath(ws, projectKey)}/issues?sort=number&topLevel=true&limit=${PARENT_OPTION_LIMIT}`,
      IssueList,
    ),
  labels: (ws: string, projectKey: string) =>
    apiRequest(`${issuesPath(ws, projectKey)}/labels`, LabelList),
};
