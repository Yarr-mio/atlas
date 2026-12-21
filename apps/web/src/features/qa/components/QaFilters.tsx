import type { Member } from '@polaris/schema';
import {
  QA_ASSIGNEE_FILTER_ALL,
  QA_STATUS_FILTER,
  type QaAssigneeFilter,
  type QaStatusFilter,
} from '@/features/qa/lib/filter';
import { QA_STATUS_LABEL } from '@/features/qa/lib/labels';
import { Select, type SelectOption } from '@/ui';

const STATUS_PREFIX = '상태: ';
const ASSIGNEE_PREFIX = '담당: ';

const STATUS_OPTIONS: SelectOption<QaStatusFilter>[] = [
  {
    value: QA_STATUS_FILTER.inProgress,
    label: `${STATUS_PREFIX}진행 중`,
  },
  { value: QA_STATUS_FILTER.all, label: `${STATUS_PREFIX}전체` },
  {
    value: QA_STATUS_FILTER.preparing,
    label: `${STATUS_PREFIX}${QA_STATUS_LABEL.preparing}`,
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
  members: readonly Member[];
  onStatusChange: (status: QaStatusFilter) => void;
  onAssigneeChange: (assignee: QaAssigneeFilter) => void;
}

/** L01 상태 · 담당 필터 */
export function QaFilters({
  status,
  assignee,
  members,
  onStatusChange,
  onAssigneeChange,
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
    </div>
  );
}
