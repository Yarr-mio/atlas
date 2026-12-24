import { DevDocHistory, RevertDocumentChangeResult } from '@polaris/schema';
import { projectPath } from '@/features/dev-docs/api/api';
import { apiRequest } from '@/shared/api-client';

/** 이력 탭(D02): 두 본문의 저장 묶음 및 역연산 되돌리기 */
export const historyApi = {
  list: (ws: string, projectKey: string, devDocId: string) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-docs/${encodeURIComponent(devDocId)}/history`,
      DevDocHistory,
    ),
  revert: (
    ws: string,
    projectKey: string,
    devDocId: string,
    changeId: string,
  ) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-docs/${encodeURIComponent(devDocId)}/history/${encodeURIComponent(changeId)}/revert`,
      RevertDocumentChangeResult,
      { method: 'POST' },
    ),
};
