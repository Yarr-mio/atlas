import { RenameDevDocResult } from '@polaris/schema';
import { projectPath } from '@/features/dev-docs/api/api';
import { apiRequest } from '@/shared/api-client';

/** 개발 문서 관리(이름 바꾸기). 휴지통은 휴지통 API(features/trash)를 쓴다 */
export const manageApi = {
  rename: (ws: string, projectKey: string, devDocId: string, title: string) =>
    apiRequest(
      `${projectPath(ws, projectKey)}/dev-docs/${encodeURIComponent(devDocId)}`,
      RenameDevDocResult,
      { method: 'PATCH', body: JSON.stringify({ title }) },
    ),
};
