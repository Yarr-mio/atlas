import {
  type QaCasePerson,
  type QaCaseScale,
  type QaCaseStatus,
  QaCaseScale as Scale,
  QaCaseStatus as Status,
} from '@polaris/schema';
import type { BadgeTone } from '@/ui';

export const QA_STATUS_LABEL: Record<QaCaseStatus, string> = {
  [Status.enum.preparing]: '준비',
  [Status.enum.first_test]: '1차 테스트',
  [Status.enum.second_test]: '2차 테스트',
  [Status.enum.awaiting_confirmation]: '확인 대기',
  [Status.enum.done]: '완료',
};

export const QA_STATUS_TONE: Record<QaCaseStatus, BadgeTone> = {
  [Status.enum.preparing]: 'neutral',
  [Status.enum.first_test]: 'info',
  [Status.enum.second_test]: 'review',
  [Status.enum.awaiting_confirmation]: 'warning',
  [Status.enum.done]: 'success',
};

export const QA_SCALE_LABEL: Record<QaCaseScale, string> = {
  [Scale.enum.full]: '전체',
  [Scale.enum.light]: '가벼운 건',
};

export const QA_EMPTY_LABEL = '—';
const MONTH_DAY_START = 5;
const ISO_DATE_SEP = '-';
const LABEL_DATE_SEP = '/';
const NAME_SEP = ' · ';

/** 마감 YYYY-MM-DD를 목록의 MM/DD로 보이며 없으면 줄표 */
export function dueOnLabel(dueOn: string | null): string {
  if (dueOn === null) {
    return QA_EMPTY_LABEL;
  }
  return dueOn.slice(MONTH_DAY_START).replace(ISO_DATE_SEP, LABEL_DATE_SEP);
}

/** 담당이 한 명이면 이름, 여럿이면 첫 사람 외 나머지 수 */
export function assigneeLabel(assignees: readonly QaCasePerson[]): string {
  const [first, ...rest] = assignees;
  if (first === undefined) {
    return QA_EMPTY_LABEL;
  }
  if (rest.length === 0) {
    return first.name;
  }
  return `${first.name} 외 ${rest.length}`;
}

/** 상세 머리 담당 이름을 가운뎃점으로 이음 */
export function assigneeNames(assignees: readonly QaCasePerson[]): string {
  if (assignees.length === 0) {
    return QA_EMPTY_LABEL;
  }
  return assignees.map((person) => person.name).join(NAME_SEP);
}

/** 빌드가 없으면 줄표 */
export function buildLabel(build: string | null): string {
  return build === null || build === '' ? QA_EMPTY_LABEL : build;
}
