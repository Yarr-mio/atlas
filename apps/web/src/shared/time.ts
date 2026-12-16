export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** from에서 to까지 달력 날짜 수(보는 사람의 시간대). 같은 날이면 0, to가 앞이면 음수 */
export const calendarDays = (from: Date, to: Date): number =>
  Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);

const YESTERDAY = 1;

/** 지난 시각 → "방금" · "12분 전" · "2시간 전" · "어제" · "3일 전" (보는 사람의 달력 날짜. 휴지통 F10 · 로그인 기기 F03) */
export function relativeTimeLabel(at: string, now: Date): string {
  const past = new Date(at);
  const elapsed = now.getTime() - past.getTime();
  if (elapsed < MINUTE_MS) {
    return '방금';
  }
  if (elapsed < HOUR_MS) {
    return `${Math.floor(elapsed / MINUTE_MS)}분 전`;
  }
  const days = calendarDays(past, now);
  if (days === 0) {
    return `${Math.floor(elapsed / HOUR_MS)}시간 전`;
  }
  return days === YESTERDAY ? '어제' : `${days}일 전`;
}
