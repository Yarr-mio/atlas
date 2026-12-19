import { useParams } from '@tanstack/react-router';
import type { DocumentRef } from '@/features/versions/api/version-api';

/** 주소의 팀 · 프로젝트와 문서 id로 버전 API 경로를 정한다 */
export function useDocumentRef(documentId: string): DocumentRef {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  return { ws, projectKey, documentId };
}
