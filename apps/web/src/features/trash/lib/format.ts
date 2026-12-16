import type { TrashKind } from '@polaris/schema';
import { calendarDays } from '@/shared/time';

export const KIND_LABEL: Record<TrashKind, string> = {
  dev_document: '개발 문서',
  issue: '이슈',
};

/** I03 토스트 목적어 */
export const KIND_OBJECT: Record<TrashKind, string> = {
  dev_document: '문서를',
  issue: '이슈를',
};

/** F10 자동 삭제: "30일 후" · "오늘" */
export function purgeLabel(purgeAt: string, now: Date): string {
  const days = calendarDays(now, new Date(purgeAt));
  return days <= 0 ? '오늘' : `${days}일 후`;
}
