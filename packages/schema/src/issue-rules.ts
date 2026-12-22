import { IssueStatus } from './issue.ts';

const HOUR_MS = 3_600_000;
const HOURS_PER_DAY = 24;
const STALE_HOURS = 24;
const CLAIM_TTL_HOURS = 2;
const BOARD_HIDE_DAYS = 14;

/** 멈춤: in_progress인데 이만큼 진행 기록이 없다(I-4, 임시값) */
export const ISSUE_STALE_AFTER_MS = STALE_HOURS * HOUR_MS;
/** 작업 점유 기본 만료. 진행 기록마다 연장(I-2, 임시값) */
export const ISSUE_CLAIM_TTL_MS = CLAIM_TTL_HOURS * HOUR_MS;
/** done · canceled는 상태가 바뀐 뒤 이만큼 지나면 보드에서 숨긴다(2026-12-09 사용자 결정) */
export const ISSUE_BOARD_HIDE_AFTER_MS =
  BOARD_HIDE_DAYS * HOURS_PER_DAY * HOUR_MS;

const CLOSED: readonly IssueStatus[] = [
  IssueStatus.enum.done,
  IssueStatus.enum.canceled,
];

function msSince(at: Date | string, now: Date): number {
  return now.getTime() - new Date(at).getTime();
}

export interface StaleInput {
  status: IssueStatus;
  /** 마지막 진행 기록 시각. 기록이 없으면 상태가 바뀐 시각 */
  lastActivityAt: Date | string;
}

/** 멈춤 = in_progress인데 24시간 진행 기록 없음 */
export function isIssueStale(
  { status, lastActivityAt }: StaleInput,
  now: Date,
): boolean {
  return (
    status === IssueStatus.enum.in_progress &&
    msSince(lastActivityAt, now) >= ISSUE_STALE_AFTER_MS
  );
}

/** 점유 만료 = 점유가 끝났는데 인계 없음. 인계 · 완료 기록은 점유를 지우므로 남은 점유가 끝났으면 만료다 */
export function isClaimExpired(
  claim: { expiresAt: Date | string } | null,
  now: Date,
): boolean {
  return claim !== null && msSince(claim.expiresAt, now) >= 0;
}

export interface BoardVisibilityInput {
  status: IssueStatus;
  statusChangedAt: Date | string;
}

/** 보드 숨김 = done · canceled가 된 지 14일 지남. 목록에서는 계속 보인다 */
export function isHiddenOnBoard(
  { status, statusChangedAt }: BoardVisibilityInput,
  now: Date,
): boolean {
  return (
    CLOSED.includes(status) &&
    msSince(statusChangedAt, now) >= ISSUE_BOARD_HIDE_AFTER_MS
  );
}
