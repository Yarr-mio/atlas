import {
  type CreateVersionTagInput,
  type RestoreVersionInput,
  type RevokeVersionApprovalInput,
  type UpdateVersionNoteInput,
  VersionCompare,
  type VersionCompareQuery,
  VersionStatus,
} from '@polaris/schema';
import {
  NoticeRecipients,
  type NoticeRecipientsQuery,
  VersionList,
  VersionNoticeList,
} from '@/features/versions/lib/change-notice-contract';
import { apiRequest, NoContent } from '@/shared/api-client';

export interface DocumentRef {
  ws: string;
  projectKey: string;
  documentId: string;
}

function versionPath(ref: DocumentRef, versionId: string) {
  return `${documentPath(ref)}/versions/${encodeURIComponent(versionId)}`;
}

function documentPath({ ws, projectKey, documentId }: DocumentRef) {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/documents/${encodeURIComponent(documentId)}`;
}

/**
 * 기획 문서 버전: 상태(CD-11 · CD-12) · 목록 · 비교(CD-28) · 태그 달기(CD-15) · 복원(CD-16) · 변경 노트 수정(CD-26) · 승인(CD-32 · CD-33) ·
 * 알림 받을 사람(CD-25) · 알림 응답(CD-24)
 */
export const versionApi = {
  status: (ref: DocumentRef) =>
    apiRequest(`${documentPath(ref)}/version-status`, VersionStatus),
  list: (ref: DocumentRef) =>
    apiRequest(`${documentPath(ref)}/versions`, VersionList),
  compare: (ref: DocumentRef, query: VersionCompareQuery) =>
    apiRequest(
      `${documentPath(ref)}/version-compare?${new URLSearchParams(query).toString()}`,
      VersionCompare,
    ),
  noticeRecipients: (ref: DocumentRef, query: NoticeRecipientsQuery) =>
    apiRequest(
      `${documentPath(ref)}/notice-recipients?${new URLSearchParams(query).toString()}`,
      NoticeRecipients,
    ),
  notices: (ref: DocumentRef, versionId: string) =>
    apiRequest(`${versionPath(ref, versionId)}/notices`, VersionNoticeList),
  tag: (ref: DocumentRef, input: CreateVersionTagInput) =>
    apiRequest(`${documentPath(ref)}/versions`, VersionStatus, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  editNote: (
    ref: DocumentRef,
    versionId: string,
    input: UpdateVersionNoteInput,
  ) =>
    apiRequest(versionPath(ref, versionId), NoContent, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  restore: (ref: DocumentRef, versionId: string, input: RestoreVersionInput) =>
    apiRequest(`${versionPath(ref, versionId)}/restore`, VersionStatus, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  approve: (ref: DocumentRef, versionId: string) =>
    apiRequest(`${versionPath(ref, versionId)}/approve`, NoContent, {
      method: 'POST',
    }),
  revokeApproval: (
    ref: DocumentRef,
    versionId: string,
    input: RevokeVersionApprovalInput,
  ) =>
    apiRequest(`${versionPath(ref, versionId)}/revoke-approval`, NoContent, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
