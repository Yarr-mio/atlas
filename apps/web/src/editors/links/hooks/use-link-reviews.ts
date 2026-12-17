import type { LinkReview } from '@polaris/schema';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { linkReviewApi } from '@/editors/links/api/link-review-api';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { linkQueryKey } from '@/editors/links/hooks/use-item-links';

const REVIEWS = 'reviews';

export interface LinkReviews {
  reviews: LinkReview[];
  acknowledge: (review: LinkReview) => void;
  /** 확인 중인 배지(연결 id 첫 값) */
  pending: string | null;
}

/**
 * 그 항목의 "바뀜" 배지(TR-7 ②)와 `확인함`. 문서 전체를 한 번 묻고 항목으로 거른다.
 * 정책 문서가 저장되면 projection SSE가 연결 쿼리(wsKeys.links)와 함께 다시 읽게 한다
 */
export function useLinkReviews(scope: LinkScope, source: string): LinkReviews {
  const { ws, projectKey, documentId } = scope;
  const queryKey = [...linkQueryKey(scope), REVIEWS, documentId];
  const client = useQueryClient();
  const { data } = useQuery({
    queryKey,
    queryFn: () => linkReviewApi.list(ws, projectKey, documentId),
  });
  const mutation = useMutation({
    mutationFn: (review: LinkReview) =>
      linkReviewApi.acknowledge(ws, projectKey, review.linkIds),
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  const reviews = useMemo(
    () => (data?.items ?? []).filter((review) => review.itemKey === source),
    [data, source],
  );
  return {
    reviews,
    acknowledge: mutation.mutate,
    pending: mutation.isPending
      ? (mutation.variables.linkIds[0] ?? null)
      : null,
  };
}
