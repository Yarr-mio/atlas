import type { CommentThread } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import {
  type CommentDocRef,
  commentApi,
} from '@/features/comments/api/comment-api';
import { wsKeys } from '@/shared/query/keys';

/** 문서의 살아 있는 대화(해결 포함). 읽기 전이면 undefined */
export function useDocumentComments(
  ref: CommentDocRef,
): CommentThread[] | undefined {
  const query = useQuery({
    queryKey: wsKeys.comments(ref.ws, ref.documentId),
    queryFn: () => commentApi.list(ref),
  });
  return query.data?.items;
}
