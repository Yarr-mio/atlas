import {
  type AssignQaBugInput,
  type CommentQaBugInput,
  type CreateQaBugInput,
  type FixQaBugInput,
  type HoldQaBugInput,
  type NeedsReproQaBugInput,
  QaBugAssigneeOptions,
  QaBugDetail,
  QaBugList,
  QaBugReport,
  type QaBugListQuery,
  type ReassignQaBugInput,
  type ReverifyQaBugInput,
  type FollowUpDocsQaBugInput,
  type StartFixQaBugInput,
  type SupplementQaBugInput,
  type UpdateQaBugInput,
  type UrgentActionQaBugInput,
} from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

function bugsPath(ws: string, projectKey: string): string {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/qa-bugs`;
}

function listQuery(query: QaBugListQuery): string {
  const params = new URLSearchParams();
  if (query.qaCaseId) {
    params.set('qaCaseId', query.qaCaseId);
  }
  if (query.assigneeId) {
    params.set('assigneeId', query.assigneeId);
  }
  if (query.tcRowId) {
    params.set('tcRowId', query.tcRowId);
  }
  if (query.status) {
    params.set('status', query.status);
  }
  if (query.filter) {
    params.set('filter', query.filter);
  }
  const text = params.toString();
  return text === '' ? '' : `?${text}`;
}

export const qaBugApi = {
  list: (ws: string, projectKey: string, query: QaBugListQuery = {}) =>
    apiRequest(`${bugsPath(ws, projectKey)}${listQuery(query)}`, QaBugList),
  get: (ws: string, projectKey: string, bugId: string) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}`,
      QaBugDetail,
    ),
  getBySeq: (ws: string, projectKey: string, seq: number) =>
    apiRequest(`${bugsPath(ws, projectKey)}/by-seq/${seq}`, QaBugDetail),
  assigneeOptions: (ws: string, projectKey: string) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/assignee-options`,
      QaBugAssigneeOptions,
    ),
  assign: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: AssignQaBugInput,
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/assign`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  reassign: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: ReassignQaBugInput,
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/reassign`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  needsRepro: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: NeedsReproQaBugInput,
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/needs-repro`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  supplement: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: SupplementQaBugInput,
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/supplement`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  resubmit: (ws: string, projectKey: string, bugId: string) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/resubmit`,
      QaBugDetail,
      { method: 'POST' },
    ),
  urgentAction: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: UrgentActionQaBugInput,
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/urgent-action`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  followUpDocs: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: FollowUpDocsQaBugInput,
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/follow-up-docs`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  startFix: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: StartFixQaBugInput = {},
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/start-fix`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  fix: (ws: string, projectKey: string, bugId: string, input: FixQaBugInput) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/fix`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  reverify: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: ReverifyQaBugInput,
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/reverify`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  hold: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: HoldQaBugInput,
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/hold`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  reopen: (ws: string, projectKey: string, bugId: string) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/reopen`,
      QaBugDetail,
      { method: 'POST' },
    ),
  comment: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: CommentQaBugInput,
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}/comments`,
      QaBugDetail,
      { method: 'POST', body: JSON.stringify(input) },
    ),
  create: (ws: string, projectKey: string, input: CreateQaBugInput) =>
    apiRequest(bugsPath(ws, projectKey), QaBugReport, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  update: (
    ws: string,
    projectKey: string,
    bugId: string,
    input: UpdateQaBugInput,
  ) =>
    apiRequest(
      `${bugsPath(ws, projectKey)}/${encodeURIComponent(bugId)}`,
      QaBugReport,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    ),
};
