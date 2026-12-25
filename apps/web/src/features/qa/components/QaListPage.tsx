import type { QaCaseListItem } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { CreateQaCaseDialog } from '@/features/qa/components/CreateQaCaseDialog';
import { QaCaseTable } from '@/features/qa/components/QaCaseTable';
import { QaFilters } from '@/features/qa/components/QaFilters';
import { useCanCreateQa } from '@/features/qa/hooks/use-can-create-qa';
import { useQaCases } from '@/features/qa/hooks/use-qa-cases';
import {
  QA_DUE_SORT,
  sortQaCasesByDue,
  type QaDueSort,
} from '@/features/qa/lib/due-sort';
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
import { Button, Skeleton } from '@/ui';

const EMPTY_LIST = 'QA 건이 없습니다';
const EMPTY_FILTER = '조건에 맞는 QA 건이 없습니다';
const LOAD_FAILED = 'QA 건을 불러오지 못했습니다.';
const SKELETON_ROWS = 4;

export interface QaListPageProps {
  ws: string;
  projectKey: string;
  teamName: string;
  createOpen?: boolean;
  onCreateOpen?: () => void;
  onCreateClose?: () => void;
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
  ws: string;
  projectKey: string;
  items: readonly QaCaseListItem[] | undefined;
  error: unknown;
  loading: boolean;
  status: QaStatusFilter;
  assignee: QaAssigneeFilter;
  dueSort: QaDueSort;
  projectId: string | undefined;
}

function ListBody({
  ws,
  projectKey,
  items,
  error,
  loading,
  status,
  assignee,
  dueSort,
  projectId,
}: ListBodyProps) {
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
  const visible = sortQaCasesByDue(
    filterQaCases(items, status, assignee),
    dueSort,
  );
  if (visible.length === 0) {
    return <EmptyNotice>{EMPTY_FILTER}</EmptyNotice>;
  }
  return (
    <QaCaseTable
      items={visible}
      ws={ws}
      projectKey={projectKey}
      projectId={projectId}
    />
  );
}

interface ListHeaderProps {
  canCreate: boolean;
  status: QaStatusFilter;
  assignee: QaAssigneeFilter;
  dueSort: QaDueSort;
  members: Parameters<typeof QaFilters>[0]['members'];
  onStatusChange: (status: QaStatusFilter) => void;
  onAssigneeChange: (assignee: QaAssigneeFilter) => void;
  onDueSortChange: (dueSort: QaDueSort) => void;
  onCreate: () => void;
}

function ListHeader({
  canCreate,
  status,
  assignee,
  dueSort,
  members,
  onStatusChange,
  onAssigneeChange,
  onDueSortChange,
  onCreate,
}: ListHeaderProps) {
  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-border-subtle bg-surface px-8 py-5">
      <h1 className="min-w-0 flex-1 text-h1 font-semibold text-text">QA 건</h1>
      <QaFilters
        status={status}
        assignee={assignee}
        dueSort={dueSort}
        members={members}
        onStatusChange={onStatusChange}
        onAssigneeChange={onAssigneeChange}
        onDueSortChange={onDueSortChange}
      />
      {canCreate && (
        <Button size="sm" leadingIcon={<Plus aria-hidden />} onClick={onCreate}>
          새 QA 건
        </Button>
      )}
    </header>
  );
}

function useCreateDialog(
  createOpen: boolean | undefined,
  onCreateOpen: (() => void) | undefined,
  onCreateClose: (() => void) | undefined,
) {
  const [localCreate, setLocalCreate] = useState(false);
  return {
    requested: createOpen ?? localCreate,
    openCreate: () => {
      onCreateOpen?.();
      if (createOpen === undefined) {
        setLocalCreate(true);
      }
    },
    closeCreate: () => {
      onCreateClose?.();
      if (createOpen === undefined) {
        setLocalCreate(false);
      }
    },
  };
}

function memberItems(
  members: ReturnType<typeof useMembers>['data'],
): NonNullable<ReturnType<typeof useMembers>['data']>['items'] {
  return members?.items ?? [];
}

/** L01 QA 건 목록 */
export function QaListPage(props: QaListPageProps) {
  const project = useProject(props.ws, props.projectKey);
  if (isNotFound(project.error)) {
    return <UnviewableDocument />;
  }
  return <QaListReady {...props} project={project} />;
}

function QaListReady({
  ws,
  projectKey,
  createOpen,
  onCreateOpen,
  onCreateClose,
  project,
}: QaListPageProps & { project: ReturnType<typeof useProject> }) {
  const list = useQaCases(ws, projectKey, project.data?.id);
  const members = useMembers(ws);
  const canCreate = useCanCreateQa(ws);
  const [status, setStatus] = useState<QaStatusFilter>(
    QA_STATUS_FILTER.preparing,
  );
  const [assignee, setAssignee] = useState<QaAssigneeFilter>(
    QA_ASSIGNEE_FILTER_ALL,
  );
  const [dueSort, setDueSort] = useState<QaDueSort>(QA_DUE_SORT.all);
  const dialog = useCreateDialog(createOpen, onCreateOpen, onCreateClose);
  const items = memberItems(members.data);

  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <ListHeader
        canCreate={canCreate}
        status={status}
        assignee={assignee}
        dueSort={dueSort}
        members={items}
        onStatusChange={setStatus}
        onAssigneeChange={setAssignee}
        onDueSortChange={setDueSort}
        onCreate={dialog.openCreate}
      />
      <div className="flex flex-col gap-3 px-8 pt-6 pb-8">
        <ListBody
          ws={ws}
          projectKey={projectKey}
          items={list.data?.items}
          error={list.error ?? project.error}
          loading={project.isPending || list.isPending}
          status={status}
          assignee={assignee}
          dueSort={dueSort}
          projectId={project.data?.id}
        />
      </div>
      {canCreate && dialog.requested && (
        <CreateQaCaseDialog
          ws={ws}
          projectKey={projectKey}
          projectId={project.data?.id}
          members={items}
          open
          onClose={dialog.closeCreate}
        />
      )}
    </div>
  );
}
