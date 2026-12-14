import type { TrashKind } from '@polaris/schema';

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const YESTERDAY = 1;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

const calendarDays = (from: Date, to: Date) =>
  Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);

export const KIND_LABEL: Record<TrashKind, string> = {
  dev_document: '개발 문서',
  issue: '이슈',
};

/** I03 토스트 목적어 */
export const KIND_OBJECT: Record<TrashKind, string> = {
  dev_document: '문서를',
  issue: '이슈를',
};

/** F10 삭제 시각: "방금" · "12분 전" · "2시간 전" · "어제" · "3일 전" (보는 사람의 달력 날짜) */
export function deletedLabel(at: string, now: Date): string {
  const deleted = new Date(at);
  const elapsed = now.getTime() - deleted.getTime();
  if (elapsed < MINUTE_MS) {
    return '방금';
  }
  if (elapsed < HOUR_MS) {
    return `${Math.floor(elapsed / MINUTE_MS)}분 전`;
  }
  const days = calendarDays(deleted, now);
  if (days === 0) {
    return `${Math.floor(elapsed / HOUR_MS)}시간 전`;
  }
  return days === YESTERDAY ? '어제' : `${days}일 전`;
}

/** F10 자동 삭제: "30일 후" · "오늘" */
export function purgeLabel(purgeAt: string, now: Date): string {
  const days = calendarDays(now, new Date(purgeAt));
  return days <= 0 ? '오늘' : `${days}일 후`;
}
