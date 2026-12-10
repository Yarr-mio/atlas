import {
  type CreateProjectInput,
  PlanningDocumentList,
  Project,
  ProjectList,
  type UpdateProjectInput,
} from '@polaris/schema';
import { apiRequest, NoContent } from '@/shared/api-client';

function projectsPath(ws: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects`;
}

function projectPath(ws: string, key: string): string {
  return `${projectsPath(ws)}/${encodeURIComponent(key)}`;
}

export const projectApi = {
  list: (ws: string) => apiRequest(projectsPath(ws), ProjectList),
  create: (ws: string, input: CreateProjectInput) =>
    apiRequest(projectsPath(ws), Project, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  get: (ws: string, key: string) => apiRequest(projectPath(ws, key), Project),
  update: (ws: string, key: string, input: UpdateProjectInput) =>
    apiRequest(projectPath(ws, key), Project, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  remove: (ws: string, key: string) =>
    apiRequest(projectPath(ws, key), NoContent, { method: 'DELETE' }),
  planningDocuments: (ws: string, key: string) =>
    apiRequest(
      `${projectPath(ws, key)}/planning-documents`,
      PlanningDocumentList,
    ),
};
