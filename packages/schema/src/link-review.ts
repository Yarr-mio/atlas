import { z } from 'zod';
import { LinkTarget } from './link-target.ts';

/**
 * 서버가 판정하는 "바뀜" 배지의 경우(TR-7). ② CSV 덮어쓰기만 서버 판정이다. ① 공통 정책 참조는 화면 설계 문서 안에서
 * 판정하고(SP-9), ③ API · 테이블은 W12
 */
export const LinkReviewReason = z.enum(['csv_overwrite']);
export type LinkReviewReason = z.infer<typeof LinkReviewReason>;

/** 이 문서 항목들의 "바뀜" 배지를 묻는다 */
export const LinkReviewQuery = z.object({ documentId: z.uuid() });
export type LinkReviewQuery = z.infer<typeof LinkReviewQuery>;

export const LINK_REVIEW_ACK_MAX = 50;

/**
 * "바뀜" 배지 하나: 이 문서의 FR · 화면(itemKey)과 바뀐 쪽(changed). 두 항목 사이 연결이 양쪽 문서에 하나씩 있을 수 있어
 * 연결 id를 모두 든다. `확인함`은 그 연결들을 함께 확인한다
 */
export const LinkReview = z.object({
  linkIds: z.array(z.uuid()).min(1),
  itemKey: z.uuid(),
  reason: LinkReviewReason,
  changed: LinkTarget,
});
export type LinkReview = z.infer<typeof LinkReview>;

export const LinkReviewList = z.object({ items: z.array(LinkReview) });
export type LinkReviewList = z.infer<typeof LinkReviewList>;

/** `확인함`: 그 연결들의 "바뀜"을 지운다 */
export const LinkReviewAcknowledge = z.object({
  linkIds: z.array(z.uuid()).min(1).max(LINK_REVIEW_ACK_MAX),
});
export type LinkReviewAcknowledge = z.infer<typeof LinkReviewAcknowledge>;
