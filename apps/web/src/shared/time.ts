// 리뷰(2026-12-17): 휴지통 · 팀 설정 · 계정 설정이 각자 두던 시간 상수와 달력 날짜 계산(같은 본문)을 한곳에 모았다
export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** from에서 to까지 달력 날짜 수(보는 사람의 시간대). 같은 날이면 0, to가 앞이면 음수 */
export const calendarDays = (from: Date, to: Date): number =>
  Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);
