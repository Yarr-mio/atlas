import {
  type InboxItem,
  InboxKind,
  InboxTab,
  PLANNING_KIND_LABEL,
  versionName,
} from '@polaris/schema';
import { relativeTimeLabel } from '@/shared/time';

/** 한 사람이 없는 일(시스템)의 이름 */
const SYSTEM_ACTOR = '시스템';

export type InboxTone = 'success' | 'neutral';

interface KindDisplay {
  label: string;
  tone: InboxTone;
  /** 제목 끝말: `PRD v1.1.0 승인` */
  action: string;
  link: string;
}

/** 종류별 칩 · 제목 · 이동 문구(C17) */
export const INBOX_KIND_DISPLAY: Readonly<Record<InboxKind, KindDisplay>> = {
  [InboxKind.enum.version_approved]: {
    label: '버전 승인',
    tone: 'success',
    action: '승인',
    link: '버전 보기',
  },
  [InboxKind.enum.version_approval_revoked]: {
    label: '승인 취소',
    tone: 'neutral',
    action: '승인 취소',
    link: '버전 보기',
  },
};

/** 무엇: `PRD v1.1.0 승인` */
export function inboxTitle(item: InboxItem): string {
  const { documentKind, label } = item.version;
  return `${PLANNING_KIND_LABEL[documentKind]} ${versionName(label)} ${INBOX_KIND_DISPLAY[item.kind].action}`;
}

/** 누가 · 언제: `하늘 · 방금` */
export function inboxMeta(item: InboxItem, now: Date): string {
  return `${item.actor?.name ?? SYSTEM_ACTOR} · ${relativeTimeLabel(item.createdAt, now)}`;
}

/** 종 배지 숫자. 0이면 배지 없음(null), 큰 수는 줄인다 */
export const INBOX_BADGE_MAX = 99;

export function inboxBadgeText(open: number): string | null {
  if (open <= 0) {
    return null;
  }
  return open > INBOX_BADGE_MAX ? `${INBOX_BADGE_MAX}+` : String(open);
}

/** 탭 문구: `미해결 n` · `해결됨` */
export function inboxTabLabel(tab: InboxTab, open: number): string {
  return tab === InboxTab.enum.open ? `미해결 ${open}` : '해결됨';
}
