import type { QaCase } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { QaCaseTable } from '@/features/qa/components/QaCaseTable';
import { useQaCases } from '@/features/qa/hooks/use-qa-cases';
import {
  loadMineReports,
  mineQaCases,
  mineReports,
  QA_MINE_FILTER,
  type QaMineFilter,
  type QaMineReport,
  showMineCases,
  showMineReports,
} from '@/features/qa/lib/mine';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { meQuery } from '@/shared/query/me-query';
import { Select, type SelectOption, Skeleton } from '@/ui';

const EMPTY_CASES = '담당한 QA 건이 없습니다';
const EMPTY_REPORTS = '작성한 리포트가 없습니다';
const LOAD_FAILED = '내 할 일을 불러오지 못했습니다.';
const FILTER_PREFIX = '할 일: ';

const FILTER_OPTIONS: SelectOption<QaMineFilter>[] = [
  { value: QA_MINE_FILTER.all, label: `${FILTER_PREFIX}전체` },
  { value: QA_MINE_FILTER.cases, label: `${FILTER_PREFIX}QA 건` },
  { value: QA_MINE_FILTER.reports, label: `${FILTER_PREFIX}리포트 건` },
];

export interface QaMinePageProps {
  ws: string;
  projectKey: string;
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === HttpStatus.NotFound;
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="text-body font-semibold text-text">{children}</h2>;
}

function EmptyNotice({ children }: { children: string }) {
  return (
    <p className="py-8 text-center text-body-sm text-text-tertiary">
      {children}
    </p>
  );
}

function ReportList({ items }: { items: readonly QaMineReport[] }) {
  if (items.length === 0) {
    return <EmptyNotice>{EMPTY_REPORTS}</EmptyNotice>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.id} className="text-body-sm text-text">
          {item.key} {item.title}
        </li>
      ))}
    </ul>
  );
}

function MineBody({
  ws,
  projectKey,
  projectId,
  items,
  reports,
  filter,
  loading,
  error,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  items: readonly QaCase[];
  reports: readonly QaMineReport[];
  filter: QaMineFilter;
  loading: boolean;
  error: unknown;
}) {
  if (error) {
    return (
      <p role="alert" className="text-body-sm text-text-danger">
        {errorMessage(error, LOAD_FAILED)}
      </p>
    );
  }
  if (loading) {
    return <Skeleton className="h-13 w-full rounded-card" />;
  }
  return (
    <div className="flex flex-col gap-6">
      {showMineCases(filter) && (
        <section className="flex flex-col gap-3">
          <SectionTitle>QA 건</SectionTitle>
          {items.length === 0 ? (
            <EmptyNotice>{EMPTY_CASES}</EmptyNotice>
          ) : (
            <QaCaseTable
              items={items}
              ws={ws}
              projectKey={projectKey}
              projectId={projectId}
            />
          )}
        </section>
      )}
      {showMineReports(filter) && (
        <section className="flex flex-col gap-3">
          <SectionTitle>리포트 건</SectionTitle>
          <ReportList items={reports} />
        </section>
      )}
    </div>
  );
}

/** L12 내 할 일이며 담당한 QA 건과 내가 쓴 리포트 */
export function QaMinePage({ ws, projectKey }: QaMinePageProps) {
  const project = useProject(ws, projectKey);
  if (isNotFound(project.error)) {
    return <UnviewableDocument />;
  }
  return <QaMineReady ws={ws} projectKey={projectKey} project={project} />;
}

function QaMineReady({
  ws,
  projectKey,
  project,
}: QaMinePageProps & { project: ReturnType<typeof useProject> }) {
  const list = useQaCases(ws, projectKey, project.data?.id);
  const meId = useQuery(meQuery).data?.id;
  const [filter, setFilter] = useState<QaMineFilter>(QA_MINE_FILTER.all);
  const cases = mineQaCases(list.data?.items ?? [], meId);
  const reports = mineReports(loadMineReports(), meId);

  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <header className="flex flex-wrap items-center gap-3 border-b border-border-subtle bg-surface px-8 py-5">
        <h1 className="min-w-0 flex-1 text-h1 font-semibold text-text">
          내 할 일
        </h1>
        <Select
          label="할 일"
          hideLabel
          size="sm"
          className="w-fit"
          value={filter}
          options={FILTER_OPTIONS}
          onChange={setFilter}
        />
      </header>
      <div className="flex flex-col gap-3 px-8 pt-6 pb-8">
        <MineBody
          ws={ws}
          projectKey={projectKey}
          projectId={project.data?.id}
          items={cases}
          reports={reports}
          filter={filter}
          loading={project.isPending || list.isPending}
          error={list.error ?? project.error}
        />
      </div>
    </div>
  );
}
