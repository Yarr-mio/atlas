/** 종 배지 숫자. 0이면 배지 없음(null), 큰 수는 줄인다 */
export const INBOX_BADGE_MAX = 99;

export function inboxBadgeText(open: number): string | null {
  if (open <= 0) {
    return null;
  }
  return open > INBOX_BADGE_MAX ? `${INBOX_BADGE_MAX}+` : String(open);
}
