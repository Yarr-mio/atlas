import {
  type CreateQaCaseInput,
  QaCase,
  QaCaseList,
  type UpdateQaCaseInput,
} from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

function qaCasesPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/qa-cases`;
}

export function qaCasePath(
  ws: string,
  projectKey: string,
  qaCaseId: string,
): string {
  return `${qaCasesPath(ws, projectKey)}/${encodeURIComponent(qaCaseId)}`;
}

export const qaCaseApi = {
  list: (ws: string, projectKey: string) =>
    apiRequest(qaCasesPath(ws, projectKey), QaCaseList),
  getBySeq: (ws: string, projectKey: string, seq: number) =>
    apiRequest(`${qaCasesPath(ws, projectKey)}/by-seq/${seq}`, QaCase),
  create: (ws: string, projectKey: string, input: CreateQaCaseInput) =>
    apiRequest(qaCasesPath(ws, projectKey), QaCase, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  update: (
    ws: string,
    projectKey: string,
    qaCaseId: string,
    input: UpdateQaCaseInput,
  ) =>
    apiRequest(qaCasePath(ws, projectKey, qaCaseId), QaCase, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
};
