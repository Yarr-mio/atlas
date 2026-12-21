import {
  type CommentPin,
  type CommentTarget,
  CommentThread,
  CommentThreadList,
} from '@polaris/schema';
import { apiRequest, NoContent } from '@/shared/api-client';

/** 댓글을 다는 문서 */
export interface CommentDocRef {
  ws: string;
  projectKey: string;
  documentId: string;
}

function threadsPath({ ws, projectKey, documentId }: CommentDocRef) {
  return `/workspaces/${encodeURIComponent(ws)}/projects/${encodeURIComponent(projectKey)}/documents/${encodeURIComponent(documentId)}/comment-threads`;
}

function threadPath(ref: CommentDocRef, threadId: string) {
  return `${threadsPath(ref)}/${encodeURIComponent(threadId)}`;
}

function messagePath(ref: CommentDocRef, threadId: string, messageId: string) {
  return `${threadPath(ref, threadId)}/messages/${encodeURIComponent(messageId)}`;
}

function post(body?: unknown): RequestInit {
  return {
    method: 'POST',
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  };
}

/** 대상 이름이 없으면 칸을 빼고 보낸다 */
function labelField(targetLabel: string | null) {
  return targetLabel ? { targetLabel } : {};
}

/** 문서 댓글(CM-1 ~ 6) */
export const commentApi = {
  list: (ref: CommentDocRef) => apiRequest(threadsPath(ref), CommentThreadList),
  create: (
    ref: CommentDocRef,
    target: CommentTarget,
    targetLabel: string | null,
    body: string,
  ) =>
    apiRequest(
      threadsPath(ref),
      CommentThread,
      post({ target, ...labelField(targetLabel), body }),
    ),
  reply: (ref: CommentDocRef, threadId: string, body: string) =>
    apiRequest(
      `${threadPath(ref, threadId)}/messages`,
      CommentThread,
      post({ body }),
    ),
  edit: (
    ref: CommentDocRef,
    threadId: string,
    messageId: string,
    body: string,
  ) =>
    apiRequest(messagePath(ref, threadId, messageId), NoContent, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    }),
  remove: (ref: CommentDocRef, threadId: string, messageId: string) =>
    apiRequest(messagePath(ref, threadId, messageId), NoContent, {
      method: 'DELETE',
    }),
  resolve: (ref: CommentDocRef, threadId: string) =>
    apiRequest(`${threadPath(ref, threadId)}/resolve`, NoContent, post()),
  movePin: (
    ref: CommentDocRef,
    threadId: string,
    pin: CommentPin,
    targetLabel: string | null,
  ) =>
    apiRequest(`${threadPath(ref, threadId)}/pin`, NoContent, {
      method: 'PATCH',
      body: JSON.stringify({ pin, ...labelField(targetLabel) }),
    }),
  /** 블록 · 글 범위 대화의 위치 고치기. 글 범위는 끝(end)도 */
  moveBlock: (
    ref: CommentDocRef,
    threadId: string,
    position: string,
    end?: string,
  ) =>
    apiRequest(`${threadPath(ref, threadId)}/position`, NoContent, {
      method: 'PATCH',
      body: JSON.stringify(
        end === undefined ? { position } : { position, end },
      ),
    }),
  reopen: (ref: CommentDocRef, threadId: string) =>
    apiRequest(`${threadPath(ref, threadId)}/reopen`, NoContent, post()),
};
