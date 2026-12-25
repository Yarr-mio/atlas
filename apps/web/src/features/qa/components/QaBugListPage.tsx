import { QaBugKind, QaBugListFilter, type QaBugReport } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  ListBody,
  ListChrome,
  type StatusFilter,
} from '@/features/qa/components/QaBugListChrome';
import { QaBugReportDialog } from '@/features/qa/components/QaBugReportDialog';
import { useCanCreateQa } from '@/features/qa/hooks/use-can-create-qa';
import { useQaBug, useQaBugs } from '@/features/qa/hooks/use-qa-bugs';
import { emptyBugForm, formFromReport } from '@/features/qa/lib/bug-form';
import { bugDraftEditable } from '@/features/qa/lib/bug-work';
import {
  QA_ASSIGNEE_FILTER_ALL,
  type QaAssigneeFilter,
} from '@/features/qa/lib/filter';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { useMembers } from '@/features/workspace-settings';
import { ApiError, HttpStatus } from '@/shared/api-client';
import { meQuery } from '@/shared/query/me-query';
import { useNavigate } from '@tanstack/react-router';

export interface QaBugListPageProps {
  ws: string;
  projectKey: string;
  qaCaseId?: string;
  embedded?: boolean;
}

function listQuery(
  filter: StatusFilter,
  assignee: QaAssigneeFilter,
  qaCaseId: string | undefined,
) {
  const assigneeId = assignee === QA_ASSIGNEE_FILTER_ALL ? undefined : assignee;
  if (filter === QaBugListFilter.enum.open) {
    return { filter: QaBugListFilter.enum.open, qaCaseId, assigneeId };
  }
  if (filter === QaBugListFilter.enum.all) {
    return { filter: QaBugListFilter.enum.all, qaCaseId, assigneeId };
  }
  return { status: filter, qaCaseId, assigneeId };
}

function useBugListState(
  ws: string,
  projectKey: string,
  qaCaseId: string | undefined,
) {
  const project = useProject(ws, projectKey);
  const me = useQuery(meQuery);
  const [filter, setFilter] = useState<StatusFilter>(QaBugListFilter.enum.open);
  const [assignee, setAssignee] = useState<QaAssigneeFilter>(
    QA_ASSIGNEE_FILTER_ALL,
  );
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const navigate = useNavigate();
  const query = useMemo(
    () => listQuery(filter, assignee, qaCaseId),
    [filter, assignee, qaCaseId],
  );
  const list = useQaBugs(ws, projectKey, project.data?.id, query);
  const members = useMembers(ws);
  const editing = useQaBug(ws, projectKey, project.data?.id, editingId);
  const initial = useMemo(
    () =>
      editingId && editing.data
        ? formFromReport(editing.data)
        : emptyBugForm(QaBugKind.enum.bug, qaCaseId ?? null),
    [editing.data, editingId, qaCaseId],
  );
  return {
    project,
    me,
    filter,
    setFilter,
    assignee,
    setAssignee,
    members,
    open,
    setOpen,
    editingId,
    setEditingId,
    navigate,
    list,
    editing,
    initial,
  };
}

/** 버그 리포트 목록과 작성 모달 */
export function QaBugListPage({
  ws,
  projectKey,
  qaCaseId,
  embedded = false,
}: QaBugListPageProps) {
  const state = useBugListState(ws, projectKey, qaCaseId);
  const canCreate = useCanCreateQa(ws);
  if (
    state.project.isError &&
    state.project.error instanceof ApiError &&
    state.project.error.status === HttpStatus.NotFound
  ) {
    return <UnviewableDocument />;
  }
  return (
    <ListView
      ws={ws}
      projectKey={projectKey}
      projectId={state.project.data?.id}
      embedded={embedded}
      canCreate={canCreate}
      state={state}
    />
  );
}

type ListState = ReturnType<typeof useBugListState>;

function openBugRow(
  item: QaBugReport,
  state: ListState,
  ws: string,
  projectKey: string,
) {
  if (
    bugDraftEditable({
      kind: item.kind,
      status: item.status,
      userId: state.me.data?.id,
      reporterId: item.createdBy.userId,
    })
  ) {
    state.setEditingId(item.id);
    state.setOpen(true);
    return;
  }
  void state.navigate({
    to: '/w/$ws/p/$projectKey/qa/bugs/$bugKey',
    params: { ws, projectKey, bugKey: item.key },
  });
}

function ListView({
  ws,
  projectKey,
  projectId,
  embedded,
  canCreate,
  state,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  embedded: boolean;
  canCreate: boolean;
  state: ListState;
}) {
  return (
    <div
      className={
        embedded
          ? 'flex flex-col gap-4'
          : 'flex min-h-full flex-col bg-surface-subtle'
      }
    >
      <ListChrome
        embedded={embedded}
        canCreate={canCreate}
        filter={state.filter}
        onFilter={state.setFilter}
        assignee={state.assignee}
        members={state.members.data?.items ?? []}
        onAssignee={state.setAssignee}
        onCreate={() => {
          state.setEditingId(undefined);
          state.setOpen(true);
        }}
      />
      <div className={embedded ? '' : 'px-8 py-5'}>
        <ListBody
          pending={state.list.isPending}
          error={state.list.isError ? state.list.error : undefined}
          items={state.list.data?.items}
          onOpen={(item) => openBugRow(item, state, ws, projectKey)}
        />
      </div>
      <ListDialog
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        state={state}
      />
    </div>
  );
}

function ListDialog({
  ws,
  projectKey,
  projectId,
  state,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  state: ListState;
}) {
  if (!state.open || (state.editingId && !state.editing.data)) {
    return null;
  }
  return (
    <QaBugReportDialog
      ws={ws}
      projectKey={projectKey}
      projectId={projectId}
      open={state.open}
      bugId={state.editingId}
      initial={state.initial}
      onClose={() => {
        state.setOpen(false);
        state.setEditingId(undefined);
      }}
    />
  );
}
