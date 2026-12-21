import { type CreateQaCaseInput, QaCase, QaCaseList } from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

function qaCasesPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/qa-cases`;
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
};
