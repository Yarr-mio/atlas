import {
  type CreateQaIncidentInput,
  QaIncident,
  QaIncidentDetail,
  QaIncidentList,
} from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

function incidentsPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/qa-incidents`;
}

export const qaIncidentApi = {
  list: (ws: string, projectKey: string) =>
    apiRequest(incidentsPath(ws, projectKey), QaIncidentList),
  getBySeq: (ws: string, projectKey: string, seq: number) =>
    apiRequest(
      `${incidentsPath(ws, projectKey)}/by-seq/${seq}`,
      QaIncidentDetail,
    ),
  create: (ws: string, projectKey: string, input: CreateQaIncidentInput) =>
    apiRequest(incidentsPath(ws, projectKey), QaIncident, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
