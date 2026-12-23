import { z } from 'zod';
import { ContractTarget } from './contract-target.ts';
import { LinkTarget } from './link-target.ts';

/**
 * 서버가 판정하는 "바뀜" 배지의 경우(TR-7). ② CSV 덮어쓰기와 ③ 연결된 API · 테이블의 계약이 바뀜(CD-9).
 * ① 공통 정책 참조는 화면 설계 문서 안에서 판정한다(SP-9)
 */
export const LinkReviewReason = z.enum(['csv_overwrite', 'contract_changed']);
export type LinkReviewReason = z.infer<typeof LinkReviewReason>;

/** 이 문서 항목들의 "바뀜" 배지를 묻는다 */
export const LinkReviewQuery = z.object({ documentId: z.uuid() });
export type LinkReviewQuery = z.infer<typeof LinkReviewQuery>;

export const LINK_REVIEW_ACK_MAX = 50;

/**
 * "바뀜" 배지 하나: 이 문서의 FR · 화면(itemKey)과 바뀐 쪽(changed). 두 항목 사이 연결이 양쪽 문서에 하나씩 있을 수 있어
 * 연결 id를 모두 든다. `확인함`은 그 연결들을 함께 확인한다
 */
const ReviewBase = z.object({
  linkIds: z.array(z.uuid()).min(1),
  itemKey: z.uuid(),
});
export const CsvReview = ReviewBase.extend({
  reason: z.literal(LinkReviewReason.enum.csv_overwrite),
  changed: LinkTarget,
});
export type CsvReview = z.infer<typeof CsvReview>;
export const ContractReview = ReviewBase.extend({
  reason: z.literal(LinkReviewReason.enum.contract_changed),
  changed: ContractTarget,
});
export type ContractReview = z.infer<typeof ContractReview>;
export const LinkReview = z.discriminatedUnion('reason', [
  CsvReview,
  ContractReview,
]);
export type LinkReview = z.infer<typeof LinkReview>;

export const LinkReviewList = z.object({ items: z.array(LinkReview) });
export type LinkReviewList = z.infer<typeof LinkReviewList>;

/** `확인함`: 그 연결들의 "바뀜"을 지운다 */
export const LinkReviewAcknowledge = z.object({
  linkIds: z.array(z.uuid()).min(1).max(LINK_REVIEW_ACK_MAX),
});
export type LinkReviewAcknowledge = z.infer<typeof LinkReviewAcknowledge>;
