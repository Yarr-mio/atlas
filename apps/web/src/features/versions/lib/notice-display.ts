import {
  ChangeNoticeEvent,
  type ChangeNoticeItem,
  type ChangeNoticeResponse,
  type VersionNoticeSummary,
} from '@polaris/schema';
import type { BadgeTone } from '@/ui';

const SEPARATOR = ' · ';
const RESTORE_PREFIX = '복원 · ';

const EVENT_LABEL: Readonly<Record<ChangeNoticeEvent, string>> = {
  tag: '변경 알림',
  restore: '복원 알림',
};

export interface ResponseBadge {
  text: string;
  tone: BadgeTone;
}

/** 버전 행 배지(CD-24): `확인 2/3` · `복원 · 확인 1/2` */
export function noticeSummaryText({
  event,
  acknowledged,
  total,
}: VersionNoticeSummary): string {
  const prefix = event === ChangeNoticeEvent.enum.restore ? RESTORE_PREFIX : '';
  return `${prefix}확인 ${acknowledged}/${total}`;
}

/** 모두 확인했으면 성공 색(CD-24) */
export function noticeSummaryTone({
  acknowledged,
  total,
}: VersionNoticeSummary): BadgeTone {
  return acknowledged >= total ? 'success' : 'neutral';
}

/** 받은 항목을 짧게(C13-2): 코드가 있으면 코드, 없으면 이름. 같은 항목은 한 번 */
export function noticeItemNames(items: readonly ChangeNoticeItem[]): string {
  const byKey = new Map(items.map((item) => [item.itemKey, item]));
  return [...byKey.values()]
    .map(({ code, label }) => code ?? label)
    .join(SEPARATOR);
}

/** 펼친 응답 목록 머리: `변경 알림 3명` */
export function noticePanelTitle(
  event: ChangeNoticeEvent,
  total: number,
): string {
  return `${EVENT_LABEL[event]} ${total}명`;
}

/** 한 사람의 응답 배지(CD-24): 확인함 · 반영함 · 일정 영향 있음. 확인 전이면 미확인 */
export function responseBadges(
  response: ChangeNoticeResponse,
): ResponseBadge[] {
  if (response.acknowledgedAt === null) {
    return [{ text: '미확인', tone: 'neutral' }];
  }
  return [
    { text: '확인함', tone: 'success' },
    ...(response.appliedAt === null
      ? []
      : [{ text: '반영함', tone: 'info' } as const]),
    ...(response.scheduleImpactNote === null
      ? []
      : [{ text: '일정 영향 있음', tone: 'warning' } as const]),
  ];
}
