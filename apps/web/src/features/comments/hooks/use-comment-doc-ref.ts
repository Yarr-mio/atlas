import { useParams } from '@tanstack/react-router';
import type { CommentDocRef } from '@/features/comments/api/comment-api';

/** 주소의 팀 · 프로젝트와 문서 id */
export function useCommentDocRef(documentId: string): CommentDocRef {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  return { ws, projectKey, documentId };
}
