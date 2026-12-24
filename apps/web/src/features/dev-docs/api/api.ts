import {
  type CreateDevBranchInput,
  type CreateDevDocInput,
  type CreateRepositoryInput,
  DevBranch,
  DevDocHead,
  DevDocTree,
  GitHubConnectStart,
  ProjectRepository,
  ProjectRepositoryList,
  type UpdateRepositoryInput,
  WikilinkNames,
} from '@polaris/schema';
import { apiRequest, NoContent } from '@/shared/api-client';

/** 프로젝트 API 경로 앞부분. 하위 영역(속성 · 필터 · 폴더 메뉴) api도 쓴다 */
export function projectPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}`;
}

const post = (body: unknown): RequestInit => ({
  method: 'POST',
  body: JSON.stringify(body),
});

export const devDocApi = {
  tree: (ws: string, projectKey: string) =>
    apiRequest(`${projectPath(ws, projectKey)}/dev-docs/tree`, DevDocTree),
  wikilinkNames: (ws: string, projectKey: string) =>
    apiRequest(`${projectPath(ws, projectKey)}/wikilink-names`, WikilinkNames),
  head: (ws: string, projectKey: string, devDocId: string) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-docs/${encodeURIComponent(devDocId)}`,
      DevDocHead,
    ),
  create: (ws: string, projectKey: string, input: CreateDevDocInput) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-docs`,
      DevDocHead,
      post(input),
    ),
  createBranch: (ws: string, projectKey: string, input: CreateDevBranchInput) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-branches`,
      DevBranch,
      post(input),
    ),
};

function repositoryPath(
  ws: string,
  projectKey: string,
  repositoryId: string,
): string {
  return `${projectPath(ws, projectKey)}/repositories/${encodeURIComponent(repositoryId)}`;
}

export const repositoryApi = {
  list: (ws: string, projectKey: string) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/repositories`,
      ProjectRepositoryList,
    ),
  create: (ws: string, projectKey: string, input: CreateRepositoryInput) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/repositories`,
      ProjectRepository,
      post(input),
    ),
  update: (
    ws: string,
    projectKey: string,
    repositoryId: string,
    input: UpdateRepositoryInput,
  ) =>
    apiRequest(
      repositoryPath(ws, projectKey, repositoryId),
      ProjectRepository,
      { method: 'PATCH', body: JSON.stringify(input) },
    ),
  /** GitHub App 연결을 시작한다. 브라우저가 갈 GitHub 주소를 준다 */
  connectApp: (ws: string, projectKey: string, repositoryId: string) =>
    apiRequest(
      `${repositoryPath(ws, projectKey, repositoryId)}/github-app`,
      GitHubConnectStart,
      { method: 'POST' },
    ),
  remove: (ws: string, projectKey: string, repositoryId: string) =>
    apiRequest(repositoryPath(ws, projectKey, repositoryId), NoContent, {
      method: 'DELETE',
    }),
};
