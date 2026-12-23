import {
  ChangeNoticeEvent,
  type VersionNotice,
  type VersionNoticeSummary,
} from '@polaris/schema';

import {
  type NoticeAnchors,
  noticeItems,
} from '@/modules/change-notice/notice-anchors.ts';

/** 버전 하나의 알림 행. sentAt 내림차순으로 읽는다 */
export const VERSION_NOTICE_SELECT = {
  event: true,
  recipientId: true,
  anchorIds: true,
  recipient: { select: { id: true, name: true } },
  acknowledgedAt: true,
  appliedAt: true,
  scheduleImpactNote: true,
} as const;

export const NEWEST_NOTICE_FIRST = { sentAt: 'desc' } as const;

interface NoticeKey {
  event: ChangeNoticeEvent;
  recipientId: string;
  acknowledgedAt: Date | null;
}

export interface VersionNoticeRow extends NoticeKey {
  recipient: { id: string; name: string };
  anchorIds: string[];
  appliedAt: Date | null;
  scheduleImpactNote: string | null;
}

/**
 * 버전 창에 셀 알림(CD-24): 같은 버전으로 여러 번 복원했으면 사람마다 마지막 알림만 센다.
 * 팀에서 빠진 사람은 더 답할 수 없으니 답한 알림만 남긴다
 */
function countedNotices<T extends NoticeKey>(
  rows: readonly T[],
  memberIds: ReadonlySet<string>,
): T[] {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const key = `${row.event}:${row.recipientId}`;
    if (!latest.has(key)) {
      latest.set(key, row);
    }
  }
  return [...latest.values()].filter(
    ({ recipientId, acknowledgedAt }) =>
      acknowledgedAt !== null || memberIds.has(recipientId),
  );
}

/** 버전 행의 "확인 n/m". 보낸 적 없는 일은 없다 */
export function noticeSummaries(
  rows: readonly NoticeKey[],
  memberIds: ReadonlySet<string>,
): VersionNoticeSummary[] {
  const counted = countedNotices(rows, memberIds);
  return ChangeNoticeEvent.options.flatMap((event) => {
    const notices = counted.filter((notice) => notice.event === event);
    return notices.length === 0
      ? []
      : [
          {
            event,
            acknowledged: notices.filter(
              ({ acknowledgedAt }) => acknowledgedAt !== null,
            ).length,
            total: notices.length,
          },
        ];
  });
}

/** 펼친 응답 목록: 받은 사람과 그 사람이 받은 항목, 각자의 응답 */
export function versionNotices(
  rows: readonly VersionNoticeRow[],
  memberIds: ReadonlySet<string>,
  anchors: NoticeAnchors,
): VersionNotice[] {
  return countedNotices(rows, memberIds).map((row) => ({
    person: row.recipient,
    event: row.event,
    items: noticeItems(row, anchors),
    acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
    appliedAt: row.appliedAt?.toISOString() ?? null,
    scheduleImpactNote: row.scheduleImpactNote,
  }));
}
