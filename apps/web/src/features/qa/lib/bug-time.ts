import { DAY_MS, HOUR_MS, MINUTE_MS } from '@/shared/time';

/** 목록의 최근 시각 표기 */
export function bugRecentLabel(iso: string, now = Date.now()): string {
  const delta = Math.max(0, now - Date.parse(iso));
  if (delta < MINUTE_MS) {
    return '방금';
  }
  if (delta < HOUR_MS) {
    return `${Math.floor(delta / MINUTE_MS)}분 전`;
  }
  if (delta < DAY_MS) {
    return `${Math.floor(delta / HOUR_MS)}시간 전`;
  }
  const date = new Date(iso);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}
