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
import { QA_BUG_DRAFT_READ_FAILED } from '@/features/qa/lib/bug-labels';
import { bugDraftEditable } from '@/features/qa/lib/bug-work';
import {
  QA_ASSIGNEE_FILTER_ALL,
  type QaAssigneeFilter,
} from '@/features/qa/lib/filter';
import { useProject } from '@/features/project';
import { UnviewableDocument } from '@/features/unviewable-document';
import { useMembers } from '@/features/workspace-settings';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';
import { meQuery } from '@/shared/query/me-query';
import { Toast } from '@/ui';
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

/** 작성 창의 열림 상태와 고른 초안, 읽지 못한 초안의 안내 */
function useBugDialog(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  qaCaseId: string | undefined,
) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const [readError, setReadError] = useState<string>();
  const editing = useQaBug(ws, projectKey, projectId, editingId);
  // 읽기 실패 시 고른 초안 비움, 나중에 창이 저절로 열리는 것 방지
  if (editingId && editing.error && !editing.data) {
    setOpen(false);
    setEditingId(undefined);
    setReadError(errorMessage(editing.error, QA_BUG_DRAFT_READ_FAILED));
  }
  const initial = useMemo(
    () =>
      editingId && editing.data
        ? formFromReport(editing.data)
        : emptyBugForm(QaBugKind.enum.bug, qaCaseId ?? null),
    [editing.data, editingId, qaCaseId],
  );
  /** 초안 없이 부르면 새 리포트 */
  const openDialog = (bugId?: string) => {
    setReadError(undefined);
    setEditingId(bugId);
    setOpen(true);
  };
  const closeDialog = () => {
    setOpen(false);
    setEditingId(undefined);
  };
  return {
    open,
    editingId,
    editing,
    initial,
    readError,
    openDialog,
    closeDialog,
    dismissReadError: () => setReadError(undefined),
  };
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
  const navigate = useNavigate();
  const query = useMemo(
    () => listQuery(filter, assignee, qaCaseId),
    [filter, assignee, qaCaseId],
  );
  const list = useQaBugs(ws, projectKey, project.data?.id, query);
  const members = useMembers(ws);
  const dialog = useBugDialog(ws, projectKey, project.data?.id, qaCaseId);
  return {
    project,
    me,
    filter,
    setFilter,
    assignee,
    setAssignee,
    members,
    navigate,
    list,
    dialog,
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
    state.dialog.openDialog(item.id);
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
        onCreate={() => state.dialog.openDialog()}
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
        dialog={state.dialog}
      />
      {state.dialog.readError && (
        <Toast
          tone="danger"
          className="fixed bottom-8 left-1/2 z-20 -translate-x-1/2"
          onDismiss={state.dialog.dismissReadError}
        >
          {state.dialog.readError}
        </Toast>
      )}
    </div>
  );
}

function ListDialog({
  ws,
  projectKey,
  projectId,
  dialog,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  dialog: ListState['dialog'];
}) {
  if (!dialog.open || (dialog.editingId && !dialog.editing.data)) {
    return null;
  }
  return (
    <QaBugReportDialog
      ws={ws}
      projectKey={projectKey}
      projectId={projectId}
      open={dialog.open}
      bugId={dialog.editingId}
      initial={dialog.initial}
      onClose={dialog.closeDialog}
    />
  );
}
