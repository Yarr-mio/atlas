import { DevDocHistory } from '@polaris/schema';
import { projectPath } from '@/features/dev-docs/api/api';
import { apiRequest } from '@/shared/api-client';

/** 이력 탭(D02): 두 본문의 저장 묶음 */
export const historyApi = {
  list: (ws: string, projectKey: string, devDocId: string) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-docs/${encodeURIComponent(devDocId)}/history`,
      DevDocHistory,
    ),
};
