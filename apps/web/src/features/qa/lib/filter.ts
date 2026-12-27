import { type QaCase, QaCaseStatus as Status } from '@polaris/schema';

/** 화면에 보이는 순서의 목록 상태 필터 */
export const QA_STATUS_FILTER = {
  /** 완료를 뺀 모든 상태 */
  active: 'active',
  all: 'all',
  preparing: Status.enum.preparing,
  inProgress: Status.enum.in_progress,
  firstTest: Status.enum.first_test,
  secondTest: Status.enum.second_test,
  awaitingConfirmation: Status.enum.awaiting_confirmation,
  done: Status.enum.done,
} as const;

export type QaStatusFilter =
  (typeof QA_STATUS_FILTER)[keyof typeof QA_STATUS_FILTER];

export const QA_ASSIGNEE_FILTER_ALL = 'all';

/** `all`이거나 팀원 userId */
export type QaAssigneeFilter = string;

export function matchesStatus(item: QaCase, filter: QaStatusFilter): boolean {
  if (filter === QA_STATUS_FILTER.all) {
    return true;
  }
  if (filter === QA_STATUS_FILTER.active) {
    return item.status !== Status.enum.done;
  }
  return item.status === filter;
}

export function matchesAssignee(
  item: QaCase,
  filter: QaAssigneeFilter,
): boolean {
  if (filter === QA_ASSIGNEE_FILTER_ALL) {
    return true;
  }
  return item.assignees.some((person) => person.userId === filter);
}

/** 상태 · 담당 필터를 모두 통과한 건만 남긴다 */
export function filterQaCases<T extends QaCase>(
  items: readonly T[],
  status: QaStatusFilter,
  assignee: QaAssigneeFilter,
): T[] {
  return items.filter(
    (item) => matchesStatus(item, status) && matchesAssignee(item, assignee),
  );
}
