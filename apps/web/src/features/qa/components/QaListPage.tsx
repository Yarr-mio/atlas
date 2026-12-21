import type { QaCase } from '@polaris/schema';
import { ClipboardCheck } from 'lucide-react';
import { useState } from 'react';
import { QaCaseTable } from '@/features/qa/components/QaCaseTable';
import { QaFilters } from '@/features/qa/components/QaFilters';
import { useQaCases } from '@/features/qa/hooks/use-qa-cases';
import {
  filterQaCases,
  QA_ASSIGNEE_FILTER_ALL,
  QA_STATUS_FILTER,
  type QaAssigneeFilter,
  type QaStatusFilter,
} from '@/features/qa/lib/filter';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { useMembers } from '@/features/workspace-settings';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { Skeleton } from '@/ui';

const EMPTY_LIST = 'QA 건이 없습니다';
const EMPTY_FILTER = '조건에 맞는 QA 건이 없습니다';
const LOAD_FAILED = 'QA 건을 불러오지 못했습니다.';
const SKELETON_ROWS = 4;

export interface QaListPageProps {
  ws: string;
  projectKey: string;
  teamName: string;
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === HttpStatus.NotFound;
}

function ListSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="QA 건을 불러오는 중"
      className="flex flex-col gap-2"
    >
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <Skeleton key={index} className="h-13 w-full rounded-card" />
      ))}
    </div>
  );
}

function EmptyNotice({ children }: { children: string }) {
  return (
    <p className="py-16 text-center text-body-sm text-text-tertiary">
      {children}
    </p>
  );
}

interface ListBodyProps {
  items: readonly QaCase[] | undefined;
  error: unknown;
  loading: boolean;
  status: QaStatusFilter;
  assignee: QaAssigneeFilter;
}

function ListBody({ items, error, loading, status, assignee }: ListBodyProps) {
  if (error) {
    return (
      <p role="alert" className="text-body-sm text-text-danger">
        {errorMessage(error, LOAD_FAILED)}
      </p>
    );
  }
  if (loading || items === undefined) {
    return <ListSkeleton />;
  }
  if (items.length === 0) {
    return <EmptyNotice>{EMPTY_LIST}</EmptyNotice>;
  }
  const visible = filterQaCases(items, status, assignee);
  if (visible.length === 0) {
    return <EmptyNotice>{EMPTY_FILTER}</EmptyNotice>;
  }
  return <QaCaseTable items={visible} />;
}

/** L01 QA 건 목록 */
export function QaListPage({ ws, projectKey, teamName }: QaListPageProps) {
  const project = useProject(ws, projectKey);
  const list = useQaCases(ws, projectKey, project.data?.id);
  const members = useMembers(ws);
  const [status, setStatus] = useState<QaStatusFilter>(
    QA_STATUS_FILTER.inProgress,
  );
  const [assignee, setAssignee] = useState<QaAssigneeFilter>(
    QA_ASSIGNEE_FILTER_ALL,
  );

  if (isNotFound(project.error)) {
    return <UnviewableDocument />;
  }

  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <header className="flex flex-wrap items-center gap-3 border-b border-border-subtle bg-surface px-8 py-5">
        <span className="flex size-8 items-center justify-center rounded-control bg-surface-muted text-icon [&_svg]:size-5">
          <ClipboardCheck aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 className="text-h1 font-semibold text-text">QA 건</h1>
          <p className="text-caption text-text-tertiary">
            {projectKey} · {teamName}
          </p>
        </div>
        <QaFilters
          status={status}
          assignee={assignee}
          members={members.data?.items ?? []}
          onStatusChange={setStatus}
          onAssigneeChange={setAssignee}
        />
      </header>
      <div className="flex flex-col gap-3 px-8 pt-6 pb-8">
        <ListBody
          items={list.data?.items}
          error={list.error ?? project.error}
          loading={project.isPending || list.isPending}
          status={status}
          assignee={assignee}
        />
      </div>
    </div>
  );
}
