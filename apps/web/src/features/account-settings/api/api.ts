import {
  type CreateAgentGrantInput,
  CreatedAgentGrant,
  DeviceSessionList,
  IdentityList,
  Me,
  MyAgentGrantList,
  ProjectList,
  type UpdateMeInput,
  WorkspaceList,
} from '@polaris/schema';
import { apiRequest, NoContent } from '@/shared/api-client';

export const accountApi = {
  updateMe: (input: UpdateMeInput) =>
    apiRequest('/me', Me, { method: 'PATCH', body: JSON.stringify(input) }),
  identities: () => apiRequest('/me/identities', IdentityList),
  unlink: (id: string) =>
    apiRequest(`/me/identities/${id}`, NoContent, { method: 'DELETE' }),
  sessions: () => apiRequest('/me/sessions', DeviceSessionList),
  revokeSession: (id: string) =>
    apiRequest(`/me/sessions/${id}`, NoContent, { method: 'DELETE' }),
  revokeOtherSessions: () =>
    apiRequest('/me/sessions', NoContent, { method: 'DELETE' }),
  workspaces: () => apiRequest('/me/workspaces', WorkspaceList),
  workspaceProjects: (ws: string) =>
    apiRequest(`/workspaces/${encodeURIComponent(ws)}/projects`, ProjectList),
  agentGrants: () => apiRequest('/me/agent-grants', MyAgentGrantList),
  revokeAgentGrant: (id: string) =>
    apiRequest(`/me/agent-grants/${encodeURIComponent(id)}`, NoContent, {
      method: 'DELETE',
    }),
  createPat: (ws: string, input: CreateAgentGrantInput) =>
    apiRequest(
      `/workspaces/${encodeURIComponent(ws)}/agent-grants`,
      CreatedAgentGrant,
      { method: 'POST', body: JSON.stringify(input) },
    ),
};
