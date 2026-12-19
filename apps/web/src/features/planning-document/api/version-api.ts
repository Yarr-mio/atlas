import { VersionStatus } from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

function documentPath(ws: string, projectKey: string, documentId: string) {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/documents/${encodeURIComponent(documentId)}`;
}

/** 기획 문서 버전 상태(CD-11 · CD-12) */
export const versionApi = {
  status: (ws: string, projectKey: string, documentId: string) =>
    apiRequest(
      `${documentPath(ws, projectKey, documentId)}/version-status`,
      VersionStatus,
    ),
};
