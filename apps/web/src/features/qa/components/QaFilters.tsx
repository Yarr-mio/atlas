import type { Member } from '@polaris/schema';
import {
  QA_ASSIGNEE_FILTER_ALL,
  QA_STATUS_FILTER,
  type QaAssigneeFilter,
  type QaStatusFilter,
} from '@/features/qa/lib/filter';
import { QA_DUE_SORT, type QaDueSort } from '@/features/qa/lib/due-sort';
import { QA_STATUS_LABEL } from '@/features/qa/lib/labels';
import { Select, type SelectOption } from '@/ui';

const STATUS_PREFIX = '상태: ';
const ASSIGNEE_PREFIX = '담당: ';
const DUE_PREFIX = '마감: ';

const STATUS_OPTIONS: SelectOption<QaStatusFilter>[] = [
  { value: QA_STATUS_FILTER.active, label: `${STATUS_PREFIX}미완료` },
  { value: QA_STATUS_FILTER.all, label: `${STATUS_PREFIX}전체` },
  {
    value: QA_STATUS_FILTER.preparing,
    label: `${STATUS_PREFIX}${QA_STATUS_LABEL.preparing}`,
  },
  {
    value: QA_STATUS_FILTER.inProgress,
    label: `${STATUS_PREFIX}${QA_STATUS_LABEL.in_progress}`,
  },
  {
    value: QA_STATUS_FILTER.firstTest,
    label: `${STATUS_PREFIX}${QA_STATUS_LABEL.first_test}`,
  },
  {
    value: QA_STATUS_FILTER.secondTest,
    label: `${STATUS_PREFIX}${QA_STATUS_LABEL.second_test}`,
  },
  {
    value: QA_STATUS_FILTER.awaitingConfirmation,
    label: `${STATUS_PREFIX}${QA_STATUS_LABEL.awaiting_confirmation}`,
  },
  {
    value: QA_STATUS_FILTER.done,
    label: `${STATUS_PREFIX}${QA_STATUS_LABEL.done}`,
  },
];

const DUE_OPTIONS: SelectOption<QaDueSort>[] = [
  { value: QA_DUE_SORT.all, label: `${DUE_PREFIX}전체` },
  { value: QA_DUE_SORT.late, label: `${DUE_PREFIX}늦은 순` },
  { value: QA_DUE_SORT.early, label: `${DUE_PREFIX}빠른 순` },
];

function assigneeOptions(
  members: readonly Member[],
): SelectOption<QaAssigneeFilter>[] {
  return [
    {
      value: QA_ASSIGNEE_FILTER_ALL,
      label: `${ASSIGNEE_PREFIX}전체`,
    },
    ...members.map((member) => ({
      value: member.userId,
      label: `${ASSIGNEE_PREFIX}${member.name}`,
    })),
  ];
}

export interface QaFiltersProps {
  status: QaStatusFilter;
  assignee: QaAssigneeFilter;
  dueSort: QaDueSort;
  members: readonly Member[];
  onStatusChange: (status: QaStatusFilter) => void;
  onAssigneeChange: (assignee: QaAssigneeFilter) => void;
  onDueSortChange: (dueSort: QaDueSort) => void;
}

/** L01 상태 · 담당 · 마감 필터 */
export function QaFilters({
  status,
  assignee,
  dueSort,
  members,
  onStatusChange,
  onAssigneeChange,
  onDueSortChange,
}: QaFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        label="상태"
        hideLabel
        size="sm"
        className="w-fit"
        value={status}
        options={STATUS_OPTIONS}
        onChange={onStatusChange}
      />
      <Select
        label="담당"
        hideLabel
        size="sm"
        className="w-fit"
        value={assignee}
        options={assigneeOptions(members)}
        onChange={onAssigneeChange}
      />
      <Select
        label="마감"
        hideLabel
        size="sm"
        className="w-fit"
        value={dueSort}
        options={DUE_OPTIONS}
        onChange={onDueSortChange}
      />
    </div>
  );
}
