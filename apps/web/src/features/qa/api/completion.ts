import {
  QaCase,
  QaCompletion,
  type RequestQaCompletionInput,
  type ReturnQaCompletionInput,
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
  confirm: (ws: string, projectKey: string, qaCaseId: string) =>
    apiRequest(`${completionPath(ws, projectKey, qaCaseId)}/confirm`, QaCase, {
      method: 'POST',
    }),
  returnToTest: (
    ws: string,
    projectKey: string,
    qaCaseId: string,
    input: ReturnQaCompletionInput,
  ) =>
    apiRequest(`${completionPath(ws, projectKey, qaCaseId)}/return`, QaCase, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
