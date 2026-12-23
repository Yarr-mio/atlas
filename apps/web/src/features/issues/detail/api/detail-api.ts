import {
  type AddIssueLinkInput,
  type CreateLabelInput,
  IssueCommentEntry,
  IssueDetail,
  IssueLink,
  IssueLinkList,
  Label,
  type UpdateIssueInput,
} from '@polaris/schema';
import { issuesPath } from '@/features/issues/api/api';
import { issuePath } from '@/features/issues/detail/timeline/api/timeline-api';
import type { IssuesParams, IssueTarget } from '@/features/issues/lib/links';
import { apiRequest, NoContent } from '@/shared/api-client';

function json(method: string, body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}

const DELETE = { method: 'DELETE' };

/** 이슈 상세(E04): 고치기(version) · 연결 · 댓글 · 새 라벨 */
export const detailApi = {
  update: (target: IssueTarget, input: UpdateIssueInput) =>
    apiRequest(issuePath(target), IssueDetail, json('PATCH', input)),
  links: (target: IssueTarget) =>
    apiRequest(`${issuePath(target)}/links`, IssueLinkList),
  addLink: (target: IssueTarget, input: AddIssueLinkInput) =>
    apiRequest(`${issuePath(target)}/links`, IssueLink, json('POST', input)),
  removeLink: (target: IssueTarget, linkId: string) =>
    apiRequest(
      `${issuePath(target)}/links/${encodeURIComponent(linkId)}`,
      NoContent,
      DELETE,
    ),
  addComment: (target: IssueTarget, body: string) =>
    apiRequest(
      `${issuePath(target)}/comments`,
      IssueCommentEntry,
      json('POST', { body }),
    ),
  editComment: (target: IssueTarget, entryId: string, body: string) =>
    apiRequest(
      `${issuePath(target)}/comments/${encodeURIComponent(entryId)}`,
      IssueCommentEntry,
      json('PATCH', { body }),
    ),
  removeComment: (target: IssueTarget, entryId: string) =>
    apiRequest(
      `${issuePath(target)}/comments/${encodeURIComponent(entryId)}`,
      NoContent,
      DELETE,
    ),
  createLabel: (target: IssuesParams, input: CreateLabelInput) =>
    apiRequest(
      `${issuesPath(target.ws, target.projectKey)}/labels`,
      Label,
      json('POST', input),
    ),
};
