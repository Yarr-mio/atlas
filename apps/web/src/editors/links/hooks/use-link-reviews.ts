import {
  type CsvReview,
  type LinkReview,
  type LinkReviewAcknowledge,
  LinkReviewReason,
} from '@polaris/schema';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { linkReviewApi } from '@/editors/links/api/link-review-api';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { linkQueryKey } from '@/editors/links/hooks/use-item-links';

const REVIEWS = 'reviews';

const NONE: readonly LinkReview[] = [];

function reviewsKey(scope: LinkScope) {
  return [...linkQueryKey(scope), REVIEWS, scope.documentId];
}

/**
 * 문서 전체의 "바뀜" 배지. 정책 문서 · 공통 문서가 저장되면 projection SSE가 연결 쿼리(wsKeys.links)와 함께 다시 읽게 한다
 */
export function useLinkReviewList(
  scope: LinkScope,
  enabled = true,
): readonly LinkReview[] {
  const { ws, projectKey, documentId } = scope;
  const { data } = useQuery({
    queryKey: reviewsKey(scope),
    queryFn: () => linkReviewApi.list(ws, projectKey, documentId),
    enabled,
  });
  return data?.items ?? NONE;
}

export interface ReviewAcknowledge {
  acknowledge: (review: LinkReview) => void;
  /** 확인 중인 배지(연결 id 첫 값) */
  pending: string | null;
}

/** 화면이 보여 준 배지까지만 확인한다. API · 테이블은 본 해시를 함께 보낸다 */
function seenOf(review: LinkReview): LinkReviewAcknowledge {
  const { linkIds } = review;
  return review.reason === LinkReviewReason.enum.contract_changed
    ? { reason: review.reason, linkIds, contentHash: review.contentHash }
    : { reason: review.reason, linkIds };
}

/** 배지의 `확인함` */
export function useAcknowledgeReview(scope: LinkScope): ReviewAcknowledge {
  const { ws, projectKey } = scope;
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (review: LinkReview) =>
      linkReviewApi.acknowledge(ws, projectKey, seenOf(review)),
    onSettled: () => client.invalidateQueries({ queryKey: reviewsKey(scope) }),
  });
  return {
    acknowledge: mutation.mutate,
    pending: mutation.isPending
      ? (mutation.variables.linkIds[0] ?? null)
      : null,
  };
}

/** 그 항목의 CSV 덮어쓰기 배지(TR-7 ②). API · 테이블 배지(③)는 그 연결 줄에 붙는다 */
export function useCsvReviews(scope: LinkScope, source: string): CsvReview[] {
  const list = useLinkReviewList(scope);
  return useMemo(
    () =>
      list.filter(
        (review): review is CsvReview =>
          review.reason === LinkReviewReason.enum.csv_overwrite &&
          review.itemKey === source,
      ),
    [list, source],
  );
}
