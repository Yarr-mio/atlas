import {
  AnchorKind,
  ContractKind,
  DevLinkItemKind,
  LinkStatus,
  type StoredAnchorKind,
} from '@polaris/schema';

export interface LinkReviewInput {
  acknowledgedHash: string | null;
}

export interface LinkTargetState {
  /** 개발 문서는 null. 내용이 바뀌어도 재검토가 뜨지 않는다(알림 노트 6절) */
  contentHash: string | null;
  deleted: boolean;
}

/**
 * 재검토 판정(S-3): 대상이 없거나 지워지면 끊김, 확인값 ≠ 대상 content_hash면 재검토 필요.
 * 화면 배지는 이 일반 판정을 그대로 띄우지 않는다. 배지는 TR-7의 경우만(needsCsvReview · needsContractReview)
 */
export function linkStatus(
  link: LinkReviewInput,
  target: LinkTargetState | null,
): LinkStatus {
  if (target === null || target.deleted) {
    return LinkStatus.enum.broken;
  }
  return target.contentHash === null ||
    link.acknowledgedHash === target.contentHash
    ? LinkStatus.enum.ok
    : LinkStatus.enum.needs_review;
}

/** "바뀜" 배지 판정에 쓰는 연결 한쪽 끝(anchor) */
export interface ReviewEnd {
  kind: StoredAnchorKind;
  reviewMark: string | null;
  deleted: boolean;
}

/** CSV 덮어쓰기 배지가 뜨는 쪽: FR · 화면(POL-10 · TR-7 ②) */
const CSV_REVIEW_KINDS: ReadonlySet<StoredAnchorKind> = new Set([
  AnchorKind.enum.requirement,
  AnchorKind.enum.screen,
]);

export interface CsvReviewPair<T extends ReviewEnd> {
  /** 덮어쓴 정책 행 */
  policy: T;
  /** 배지가 뜨는 FR · 화면 */
  item: T;
}

/** 정책 행 ↔ FR · 화면 연결이면 두 끝을 나눠 준다(연결 방향은 상관없다). 아니면 null */
export function csvReviewPair<T extends ReviewEnd>(
  a: T,
  b: T,
): CsvReviewPair<T> | null {
  if (a.kind === AnchorKind.enum.policy_row && CSV_REVIEW_KINDS.has(b.kind)) {
    return { policy: a, item: b };
  }
  if (b.kind === AnchorKind.enum.policy_row && CSV_REVIEW_KINDS.has(a.kind)) {
    return { policy: b, item: a };
  }
  return null;
}

/** 처음 투영하는 연결의 확인값: 그때 정책 행의 덮어쓰기 표시. 연결한 뒤에 덮어써야 배지가 뜬다 */
export function initialAcknowledgedMark(
  source: ReviewEnd,
  target: ReviewEnd | null,
): string | null {
  const pair = target ? csvReviewPair(source, target) : null;
  return pair?.policy.reviewMark ?? null;
}

/**
 * TR-7 ② "바뀜" 배지: 정책 행 ↔ FR · 화면 연결에서 정책 행이 덮어써졌고 그 뒤 `확인함`을 누르지 않았다.
 * 두 끝이 살아 있을 때만. 그 밖의 내용 변경(화면 요소의 클릭 동작 등)으로는 뜨지 않는다(2026-12-17 결정)
 */
export function needsCsvReview(
  link: { acknowledgedMark: string | null },
  source: ReviewEnd,
  target: ReviewEnd | null,
): boolean {
  if (!target || source.deleted || target.deleted) {
    return false;
  }
  const mark = csvReviewPair(source, target)?.policy.reviewMark ?? null;
  return mark !== null && mark !== link.acknowledgedMark;
}

/** 엔드포인트 · 테이블 배지 판정에 쓰는 연결 한쪽 끝 */
export type ContractEnd = Pick<ReviewEnd, 'kind' | 'deleted'> & {
  contentHash: string | null;
};

/**
 * TR-7 ③ "API가 바뀜" · "테이블이 바뀜"(CD-9): FR · 화면에서 나간 연결의 엔드포인트 · 테이블 계약이 확인값과 다르다.
 * 두 끝이 살아 있을 때만. 지운 대상은 배지가 아니라 "대상 삭제됨"이다
 */
export function needsContractReview(
  link: LinkReviewInput,
  source: Pick<ReviewEnd, 'kind' | 'deleted'>,
  target: ContractEnd | null,
): boolean {
  return (
    target !== null &&
    !source.deleted &&
    DevLinkItemKind.safeParse(source.kind).success &&
    ContractKind.safeParse(target.kind).success &&
    linkStatus(link, target) === LinkStatus.enum.needs_review
  );
}
