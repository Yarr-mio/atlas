import {
  type Member,
  QaBugListFilter,
  QaBugStatus,
  type QaBugReport,
} from '@polaris/schema';
import { Plus } from 'lucide-react';
import { QaBugTable } from '@/features/qa/components/QaBugTable';
import { QA_BUG_STATUS_LABEL } from '@/features/qa/lib/bug-labels';
import {
  QA_ASSIGNEE_FILTER_ALL,
  type QaAssigneeFilter,
} from '@/features/qa/lib/filter';
import { errorMessage } from '@/shared/api-client';
import { Button, Select, Skeleton } from '@/ui';

const EMPTY_LIST = '버그 리포트가 없습니다';
const LOAD_FAILED = '버그 리포트를 불러오지 못했습니다.';

export type StatusFilter =
  | typeof QaBugListFilter.enum.open
  | typeof QaBugListFilter.enum.all
  | QaBugStatus;

export function FilterSelect({
  filter,
  onChange,
}: {
  filter: StatusFilter;
  onChange: (value: StatusFilter) => void;
}) {
  return (
    <Select
      label="상태"
      hideLabel
      className="w-fit"
      value={filter}
      options={[
        { value: QaBugListFilter.enum.open, label: '상태: 열림' },
        { value: QaBugListFilter.enum.all, label: '상태: 전체' },
        ...QaBugStatus.options.map((status) => ({
          value: status,
          label: `상태: ${QA_BUG_STATUS_LABEL[status]}`,
        })),
      ]}
      onChange={onChange}
    />
  );
}

export function AssigneeSelect({
  assignee,
  members,
  onChange,
}: {
  assignee: QaAssigneeFilter;
  members: readonly Member[];
  onChange: (value: QaAssigneeFilter) => void;
}) {
  return (
    <Select
      label="담당"
      hideLabel
      className="w-fit"
      value={assignee}
      options={[
        { value: QA_ASSIGNEE_FILTER_ALL, label: '담당: 전체' },
        ...members.map((member) => ({
          value: member.userId,
          label: `담당: ${member.name}`,
        })),
      ]}
      onChange={onChange}
    />
  );
}

export function ListBody({
  pending,
  error,
  items,
  onOpen,
}: {
  pending: boolean;
  error: unknown;
  items: readonly QaBugReport[] | undefined;
  onOpen: (item: QaBugReport) => void;
}) {
  if (pending) {
    return (
      <div
        aria-busy="true"
        aria-label="버그 리포트를 불러오는 중"
        className="flex flex-col gap-2"
      >
        <Skeleton className="h-13 w-full rounded-card" />
        <Skeleton className="h-13 w-full rounded-card" />
      </div>
    );
  }
  if (error) {
    return (
      <p
        role="alert"
        className="py-16 text-center text-body-sm text-text-danger"
      >
        {errorMessage(error, LOAD_FAILED)}
      </p>
    );
  }
  if (!items || items.length === 0) {
    return (
      <p className="py-16 text-center text-body-sm text-text-tertiary">
        {EMPTY_LIST}
      </p>
    );
  }
  return <QaBugTable items={items} onOpen={onOpen} />;
}

export function ListChrome({
  embedded,
  canCreate,
  filter,
  onFilter,
  assignee,
  members,
  onAssignee,
  onCreate,
}: {
  embedded: boolean;
  canCreate: boolean;
  filter: StatusFilter;
  onFilter: (value: StatusFilter) => void;
  assignee: QaAssigneeFilter;
  members: readonly Member[];
  onAssignee: (value: QaAssigneeFilter) => void;
  onCreate: () => void;
}) {
  const createButton = canCreate ? (
    <Button size="sm" leadingIcon={<Plus aria-hidden />} onClick={onCreate}>
      새 리포트
    </Button>
  ) : null;
  const filters = (
    <>
      <FilterSelect filter={filter} onChange={onFilter} />
      <AssigneeSelect
        assignee={assignee}
        members={members}
        onChange={onAssignee}
      />
    </>
  );
  if (embedded) {
    return (
      <div className="flex justify-end gap-3">
        {filters}
        {createButton}
      </div>
    );
  }
  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-border-subtle bg-surface px-8 py-5">
      <h1 className="min-w-0 flex-1 text-h1 font-semibold text-text">
        버그 리포트
      </h1>
      {filters}
      {createButton}
    </header>
  );
}
