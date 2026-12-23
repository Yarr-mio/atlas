import {
  ContractDocList,
  DevDocTree,
  DevLinkList,
  MemberList,
  type SetDevAssigneeInput,
} from '@polaris/schema';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { apiRequest, NoContent } from '@/shared/api-client';

const workspacePath = (ws: string) => `/workspaces/${encodeURIComponent(ws)}`;

const projectPath = (ws: string, projectKey: string) =>
  `${workspacePath(ws)}/projects/${encodeURIComponent(projectKey)}`;

/** 개발 담당 · 개발 문서를 다는 기획 문서 */
type DevLinkDocument = Pick<LinkScope, 'ws' | 'projectKey' | 'documentId'>;

/** 기획 편집기가 읽는 개발 연결 · 개발 문서 · 팀원. 의존 방향 때문에 features의 api를 부르지 못한다 */
export const devLinkApi = {
  list: ({ ws, projectKey, documentId }: DevLinkDocument) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-links?${new URLSearchParams({ documentId })}`,
      DevLinkList,
    ),
  assign: (
    { ws, projectKey, documentId }: DevLinkDocument,
    itemKey: string,
    input: SetDevAssigneeInput,
  ) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-links/${encodeURIComponent(documentId)}/items/${encodeURIComponent(itemKey)}/assignee`,
      NoContent,
      { method: 'PUT', body: JSON.stringify(input) },
    ),
  tree: (ws: string, projectKey: string) =>
    apiRequest(`${projectPath(ws, projectKey)}/dev-docs/tree`, DevDocTree),
  contracts: (ws: string, projectKey: string) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/link-targets/contracts`,
      ContractDocList,
    ),
  members: (ws: string) =>
    apiRequest(`${workspacePath(ws)}/members`, MemberList),
};
