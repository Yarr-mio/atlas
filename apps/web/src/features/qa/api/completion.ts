import {
  QaCase,
  QaCompletion,
  type RequestQaCompletionInput,
} from '@polaris/schema';
import { qaCasePath } from '@/features/qa/api/api';
import { apiRequest } from '@/shared/api-client';

function completionPath(
  ws: string,
  projectKey: string,
  qaCaseId: string,
): string {
  return `${qaCasePath(ws, projectKey, qaCaseId)}/completion`;
}

export const qaCompletionApi = {
  get: (ws: string, projectKey: string, qaCaseId: string) =>
    apiRequest(completionPath(ws, projectKey, qaCaseId), QaCompletion),
  request: (
    ws: string,
    projectKey: string,
    qaCaseId: string,
    input: RequestQaCompletionInput,
  ) =>
    apiRequest(`${completionPath(ws, projectKey, qaCaseId)}/request`, QaCase, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  settle: (
    ws: string,
    projectKey: string,
    qaCaseId: string,
    action: 'confirm' | 'return',
  ) =>
    apiRequest(
      `${completionPath(ws, projectKey, qaCaseId)}/${action}`,
      QaCase,
      { method: 'POST' },
    ),
};
