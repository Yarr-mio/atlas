import {
  type QaCase,
  type QaCaseStatus,
  QaCaseStatus as Status,
} from '@polaris/schema';

/** 목록 상태 필터. `in_progress`는 완료를 뺀 네 상태 */
export const QA_STATUS_FILTER = {
  inProgress: 'in_progress',
  all: 'all',
  preparing: Status.enum.preparing,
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

const IN_PROGRESS: ReadonlySet<QaCaseStatus> = new Set([
  Status.enum.preparing,
  Status.enum.first_test,
  Status.enum.second_test,
  Status.enum.awaiting_confirmation,
]);

export function matchesStatus(item: QaCase, filter: QaStatusFilter): boolean {
  if (filter === QA_STATUS_FILTER.all) {
    return true;
  }
  if (filter === QA_STATUS_FILTER.inProgress) {
    return IN_PROGRESS.has(item.status);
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
export function filterQaCases(
  items: readonly QaCase[],
  status: QaStatusFilter,
  assignee: QaAssigneeFilter,
): QaCase[] {
  return items.filter(
    (item) => matchesStatus(item, status) && matchesAssignee(item, assignee),
  );
}
