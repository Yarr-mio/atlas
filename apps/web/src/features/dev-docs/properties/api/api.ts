import {
  DevDocProperties,
  LinkedIssueList,
  type UpdateDevDocPropertiesInput,
} from '@polaris/schema';
import { projectPath } from '@/features/dev-docs/api/api';
import { apiRequest, NoContent } from '@/shared/api-client';

function docPath(ws: string, projectKey: string, devDocId: string): string {
  return `${projectPath(ws, projectKey)}/dev-docs/${encodeURIComponent(devDocId)}`;
}

function assigneePath(
  ws: string,
  projectKey: string,
  devDocId: string,
  userId: string,
): string {
  return `${docPath(ws, projectKey, devDocId)}/assignees/${encodeURIComponent(userId)}`;
}

/** 오른쪽 속성 패널(D-3): 속성 읽기 · 자유 속성 저장 · 공통 문서 담당 */
export const propertiesApi = {
  /** 연결 묶음 `이슈` 줄(I-9 역조회, 저장은 issue_link · issue_branch) */
  issues: (ws: string, projectKey: string, devDocId: string) =>
    apiRequest(`${docPath(ws, projectKey, devDocId)}/issues`, LinkedIssueList),
  get: (ws: string, projectKey: string, devDocId: string) =>
    apiRequest(
      `${docPath(ws, projectKey, devDocId)}/properties`,
      DevDocProperties,
    ),
  update: (
    ws: string,
    projectKey: string,
    devDocId: string,
    input: UpdateDevDocPropertiesInput,
  ) =>
    apiRequest(
      `${docPath(ws, projectKey, devDocId)}/properties`,
      DevDocProperties,
      { method: 'PATCH', body: JSON.stringify(input) },
    ),
  addAssignee: (
    ws: string,
    projectKey: string,
    devDocId: string,
    userId: string,
  ) =>
    apiRequest(assigneePath(ws, projectKey, devDocId, userId), NoContent, {
      method: 'PUT',
    }),
  removeAssignee: (
    ws: string,
    projectKey: string,
    devDocId: string,
    userId: string,
  ) =>
    apiRequest(assigneePath(ws, projectKey, devDocId, userId), NoContent, {
      method: 'DELETE',
    }),
};
