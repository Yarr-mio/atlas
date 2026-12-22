import {
  QaTcWorkbook,
  type QaTcWorkbook as QaTcWorkbookValue,
} from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

function workbookPath(
  ws: string,
  projectKey: string,
  qaCaseId: string,
): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/qa-cases/${encodeURIComponent(qaCaseId)}/tc-workbook`;
}

export const qaTcWorkbookApi = {
  get: (ws: string, projectKey: string, qaCaseId: string) =>
    apiRequest(workbookPath(ws, projectKey, qaCaseId), QaTcWorkbook),
  create: (ws: string, projectKey: string, qaCaseId: string) =>
    apiRequest<QaTcWorkbookValue>(
      workbookPath(ws, projectKey, qaCaseId),
      QaTcWorkbook,
      { method: 'POST' },
    ),
};
