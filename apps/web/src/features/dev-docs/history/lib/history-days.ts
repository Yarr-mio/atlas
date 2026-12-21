import {
  DEV_DOC_TIME_ZONE,
  type DevDocHistoryEntry,
  PREAMBLE_SECTION_TITLE,
  SectionChangeKind,
} from '@polaris/schema';
import type { BadgeTone } from '@/ui';

const DAY_LOCALE = 'en-CA';
const LABEL_LOCALE = 'ko-KR';
const ONE_DAY = 1;
const DAY_MS = 86_400_000;

const dayKey = new Intl.DateTimeFormat(DAY_LOCALE, {
  timeZone: DEV_DOC_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const dateLabel = new Intl.DateTimeFormat(LABEL_LOCALE, {
  timeZone: DEV_DOC_TIME_ZONE,
  month: 'long',
  day: 'numeric',
});
const timeLabel = new Intl.DateTimeFormat(LABEL_LOCALE, {
  timeZone: DEV_DOC_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export const CHANGE_LABEL: Readonly<Record<SectionChangeKind, string>> = {
  added: '추가',
  updated: '변경',
  deleted: '삭제',
};

export const CHANGE_TONE: Readonly<Record<SectionChangeKind, BadgeTone>> = {
  [SectionChangeKind.enum.added]: 'success',
  [SectionChangeKind.enum.updated]: 'info',
  [SectionChangeKind.enum.deleted]: 'danger',
};

const PREAMBLE_LABEL = '첫 제목 앞';

/** 바뀐 절 한 줄의 이름. 첫 H2 앞부분은 이름이 없다 */
export function sectionLabel(title: string): string {
  return title === PREAMBLE_SECTION_TITLE ? PREAMBLE_LABEL : title;
}

/** 저장 시각(서비스 기준 시간대, 개발 문서 날짜와 같다) "14:20" */
export function savedAt(at: string): string {
  return timeLabel.format(new Date(at));
}

export interface HistoryDay {
  key: string;
  label: string;
  entries: DevDocHistoryEntry[];
}

function dayLabel(key: string, now: Date): string {
  if (key === dayKey.format(now)) {
    return '오늘';
  }
  if (key === dayKey.format(new Date(now.getTime() - ONE_DAY * DAY_MS))) {
    return '어제';
  }
  return dateLabel.format(new Date(`${key}T12:00:00Z`));
}

/** 이력 탭(D02): 날짜 → 저장 묶음. 받은 순서(최근 것부터)를 지킨다 */
export function historyDays(
  entries: readonly DevDocHistoryEntry[],
  now: Date,
): HistoryDay[] {
  const days: HistoryDay[] = [];
  for (const entry of entries) {
    const key = dayKey.format(new Date(entry.at));
    const last = days.at(-1);
    if (last?.key === key) {
      last.entries.push(entry);
    } else {
      days.push({ key, label: dayLabel(key, now), entries: [entry] });
    }
  }
  return days;
}
