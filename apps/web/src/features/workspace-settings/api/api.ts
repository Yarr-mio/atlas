import {
  AgentGuide,
  AuditList,
  type CreateEmailInvitesInput,
  CreatedInviteLink,
  type CreateInviteLinkInput,
  type CreateWorkspaceInput,
  type InviteRole,
  InviteOverview,
  MemberList,
  WorkspaceSummary,
} from '@polaris/schema';
import type { AuditLogSearch } from '@/features/workspace-settings/lib/audit-filter';
import { apiRequest, NoContent } from '@/shared/api-client';

const base = (ws: string) => `/workspaces/${encodeURIComponent(ws)}`;

function send(method: string, body?: unknown): RequestInit {
  return {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

export const workspaceApi = {
  create: (input: CreateWorkspaceInput) =>
    apiRequest('/workspaces', WorkspaceSummary, send('POST', input)),
  get: (ws: string) => apiRequest(base(ws), WorkspaceSummary),
  rename: (ws: string, name: string) =>
    apiRequest(base(ws), WorkspaceSummary, send('PATCH', { name })),
  members: (ws: string) => apiRequest(`${base(ws)}/members`, MemberList),
  changeRole: (ws: string, userId: string, role: InviteRole) =>
    apiRequest(
      `${base(ws)}/members/${userId}`,
      NoContent,
      send('PATCH', { role }),
    ),
  removeMember: (ws: string, userId: string) =>
    apiRequest(`${base(ws)}/members/${userId}`, NoContent, send('DELETE')),
  invites: (ws: string) => apiRequest(`${base(ws)}/invites`, InviteOverview),
  inviteEmails: (ws: string, input: CreateEmailInvitesInput) =>
    apiRequest(`${base(ws)}/invites`, NoContent, send('POST', input)),
  resendInvite: (ws: string, id: string) =>
    apiRequest(`${base(ws)}/invites/${id}/resend`, NoContent, send('POST')),
  revokeInvite: (ws: string, id: string) =>
    apiRequest(`${base(ws)}/invites/${id}`, NoContent, send('DELETE')),
  createLink: (ws: string, input: CreateInviteLinkInput) =>
    apiRequest(
      `${base(ws)}/invite-links`,
      CreatedInviteLink,
      send('POST', input),
    ),
  agentGuide: (ws: string) => apiRequest(`${base(ws)}/agent-guide`, AgentGuide),
  saveAgentGuide: (ws: string, content: string) =>
    apiRequest(`${base(ws)}/agent-guide`, AgentGuide, send('PUT', { content })),
  auditLogs: (ws: string, search: AuditLogSearch) =>
    apiRequest(
      `${base(ws)}/audit-logs?${new URLSearchParams(search).toString()}`,
      AuditList,
    ),
};
