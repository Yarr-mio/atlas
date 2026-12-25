import { type QaCase, QaCaseStatus as Status } from '@polaris/schema';

/** 목록 상태 필터. `all`만 묶음이고 나머지는 QA 건 상태와 같다 */
export const QA_STATUS_FILTER = {
  preparing: Status.enum.preparing,
  inProgress: Status.enum.in_progress,
  all: 'all',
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
