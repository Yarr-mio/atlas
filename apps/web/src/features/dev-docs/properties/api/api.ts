import {
  DevBranch,
  DevDocProperties,
  LinkedIssueList,
  type PlanningLinkInput,
  PlanningLinkList,
  type UpdateDevDocPropertiesInput,
} from '@polaris/schema';
import { projectPath } from '@/features/dev-docs/api/api';
import { apiRequest, NoContent } from '@/shared/api-client';

function docPath(ws: string, projectKey: string, devDocId: string): string {
  return `${projectPath(ws, projectKey)}/dev-docs/${encodeURIComponent(devDocId)}`;
}

function planningLinksPath(
  ws: string,
  projectKey: string,
  devDocId: string,
): string {
  return `${docPath(ws, projectKey, devDocId)}/planning-links`;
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
  /** 시스템 속성 `레포` 줄(D-7): 브랜치 폴더째 옮긴다 */
  moveBranch: (
    ws: string,
    projectKey: string,
    branchId: string,
    repositoryId: string,
  ) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-branches/${encodeURIComponent(branchId)}`,
      DevBranch,
      { method: 'PATCH', body: JSON.stringify({ repositoryId }) },
    ),
  /** 연결 묶음 `기획` 줄(CD-3): 이 문서를 가리키는 FR · 화면. 원본은 기획 문서 Y.Doc이라 서버가 그 문서에 넣고 뺀다 */
  planningLinks: (ws: string, projectKey: string, devDocId: string) =>
    apiRequest(planningLinksPath(ws, projectKey, devDocId), PlanningLinkList),
  linkPlanning: (
    ws: string,
    projectKey: string,
    devDocId: string,
    target: PlanningLinkInput,
  ) =>
    apiRequest(planningLinksPath(ws, projectKey, devDocId), NoContent, {
      method: 'POST',
      body: JSON.stringify(target),
    }),
  unlinkPlanning: (
    ws: string,
    projectKey: string,
    devDocId: string,
    target: PlanningLinkInput,
  ) =>
    apiRequest(planningLinksPath(ws, projectKey, devDocId), NoContent, {
      method: 'DELETE',
      body: JSON.stringify(target),
    }),
};
