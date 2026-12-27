import type { QaTask } from '@polaris/schema';
import { useState } from 'react';
import { QaTaskTable } from '@/features/qa/components/QaTaskTable';
import { useQaTasks } from '@/features/qa/hooks/use-qa-tasks';
import {
  filterQaTasks,
  QA_MINE_FILTER_ALL,
  QA_TASK_GROUP,
  QA_TASK_GROUP_LABEL,
  QA_TASK_LABEL,
  type QaMineFilter,
  type QaMineGroup,
  qaTaskFilterIn,
  qaTaskKindsOf,
} from '@/features/qa/lib/mine';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { Select, type SelectOption, Skeleton } from '@/ui';

const EMPTY_LIST = '남은 할 일이 없습니다';
const EMPTY_FILTER = '조건에 맞는 할 일이 없습니다';
const LOAD_FAILED = '내 할 일을 불러오지 못했습니다.';
const FILTER_PREFIX = '할 일: ';

const GROUP_PREFIX = '분류: ';

const GROUP_OPTIONS: SelectOption<QaMineGroup>[] = [
  { value: QA_MINE_FILTER_ALL, label: `${GROUP_PREFIX}전체` },
  ...Object.values(QA_TASK_GROUP).map((group) => ({
    value: group,
    label: `${GROUP_PREFIX}${QA_TASK_GROUP_LABEL[group]}`,
  })),
];

function filterOptions(group: QaMineGroup): SelectOption<QaMineFilter>[] {
  return [
    { value: QA_MINE_FILTER_ALL, label: `${FILTER_PREFIX}전체` },
    ...qaTaskKindsOf(group).map((kind) => ({
      value: kind,
      label: `${FILTER_PREFIX}${QA_TASK_LABEL[kind]}`,
    })),
  ];
}

export interface QaMinePageProps {
  ws: string;
  projectKey: string;
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === HttpStatus.NotFound;
}

function EmptyNotice({ children }: { children: string }) {
  return (
    <p className="py-16 text-center text-body-sm text-text-tertiary">
      {children}
    </p>
  );
}

function MineBody({
  ws,
  projectKey,
  items,
  group,
  filter,
  error,
}: QaMinePageProps & {
  items: readonly QaTask[] | undefined;
  group: QaMineGroup;
  filter: QaMineFilter;
  error: unknown;
}) {
  if (error) {
    return (
      <p role="alert" className="text-body-sm text-text-danger">
        {errorMessage(error, LOAD_FAILED)}
      </p>
    );
  }
  if (items === undefined) {
    return (
      <div aria-busy="true" aria-label="내 할 일을 불러오는 중">
        <Skeleton className="h-13 w-full rounded-card" />
      </div>
    );
  }
  if (items.length === 0) {
    return <EmptyNotice>{EMPTY_LIST}</EmptyNotice>;
  }
  const visible = filterQaTasks(items, group, filter);
  if (visible.length === 0) {
    return <EmptyNotice>{EMPTY_FILTER}</EmptyNotice>;
  }
  return <QaTaskTable items={visible} ws={ws} projectKey={projectKey} />;
}

/** L12 내 할 일, 담당한 QA 건, 미실행 TC, 재검증하거나 수정하거나 담당을 정할 리포트 */
export function QaMinePage({ ws, projectKey }: QaMinePageProps) {
  const project = useProject(ws, projectKey);
  const tasks = useQaTasks(ws, projectKey, project.data?.id);
  const [group, setGroup] = useState<QaMineGroup>(QA_MINE_FILTER_ALL);
  const [filter, setFilter] = useState<QaMineFilter>(QA_MINE_FILTER_ALL);
  if (isNotFound(project.error)) {
    return <UnviewableDocument />;
  }
  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <header className="flex flex-wrap items-center gap-3 border-b border-border-subtle bg-surface px-8 py-5">
        <h1 className="min-w-0 flex-1 text-h1 font-semibold text-text">
          내 할 일
        </h1>
        <Select
          label="분류"
          hideLabel
          size="sm"
          className="w-fit"
          value={group}
          options={GROUP_OPTIONS}
          onChange={(next) => {
            setGroup(next);
            setFilter(qaTaskFilterIn(next, filter));
          }}
        />
        <Select
          label="할 일"
          hideLabel
          size="sm"
          className="w-fit"
          value={filter}
          options={filterOptions(group)}
          onChange={setFilter}
        />
      </header>
      <div className="flex flex-col gap-3 px-8 pt-6 pb-8">
        <MineBody
          ws={ws}
          projectKey={projectKey}
          items={tasks.data?.items}
          group={group}
          filter={filter}
          error={tasks.error ?? project.error}
        />
      </div>
    </div>
  );
}
