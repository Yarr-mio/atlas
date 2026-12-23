import {
  type ChangePlanningOwnerInput,
  type CreateProjectInput,
  PlanningApproverList,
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

function approverPath(ws: string, key: string, userId: string): string {
  return `${projectPath(ws, key)}/planning-approvers/${encodeURIComponent(userId)}`;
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
  changePlanningOwner: (
    ws: string,
    key: string,
    documentId: string,
    input: ChangePlanningOwnerInput,
  ) =>
    apiRequest(
      `${projectPath(ws, key)}/planning-documents/${encodeURIComponent(documentId)}/owner`,
      NoContent,
      { method: 'PUT', body: JSON.stringify(input) },
    ),
  approvers: (ws: string, key: string) =>
    apiRequest(
      `${projectPath(ws, key)}/planning-approvers`,
      PlanningApproverList,
    ),
  addApprover: (ws: string, key: string, userId: string) =>
    apiRequest(approverPath(ws, key, userId), NoContent, { method: 'PUT' }),
  removeApprover: (ws: string, key: string, userId: string) =>
    apiRequest(approverPath(ws, key, userId), NoContent, { method: 'DELETE' }),
};
