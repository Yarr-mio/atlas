import {
  QaBugStatus,
  type QaBugTask,
  type QaTask,
  QaTaskKind,
} from '@polaris/schema';
import { Link, useNavigate } from '@tanstack/react-router';
import type { MouseEvent } from 'react';
import { QaBugTitle } from '@/features/qa/components/QaBugTitle';
import {
  QA_BUG_KIND_LABEL,
  QA_BUG_KIND_TONE,
  QA_BUG_REOPENED,
} from '@/features/qa/lib/bug-labels';
import {
  QA_DETAIL_TAB_DEFAULT,
  qaDetailSearch,
} from '@/features/qa/lib/detail-search';
import { QA_EMPTY_LABEL } from '@/features/qa/lib/labels';
import {
  QA_TASK_LABEL,
  QA_TASK_TONE,
  qaTaskProgress,
  qaTaskRecent,
  qaTaskStatus,
} from '@/features/qa/lib/mine';
import { mentionPlainText } from '@/features/qa/lib/qa-tc-mention';
import { Avatar, Badge, cx, SettingsTable, type TableColumn } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const COLUMNS: TableColumn[] = [
  { label: '키', width: 'w-20' },
  { label: '제목' },
  { label: '할 일', width: 'w-20' },
  { label: '상태', width: 'w-36' },
  { label: '진행', width: 'w-32' },
  { label: 'QA 건', width: 'w-18' },
  { label: '요청한 사람', width: 'w-28' },
  { label: '최근', width: 'w-24' },
];

function taskLink(task: QaTask, ws: string, projectKey: string) {
  if (task.kind === QaTaskKind.enum.case) {
    return {
      to: '/w/$ws/p/$projectKey/qa/$qaKey' as const,
      params: { ws, projectKey, qaKey: task.key },
      search: {},
    };
  }
  if (task.kind === QaTaskKind.enum.test) {
    return {
      to: '/w/$ws/p/$projectKey/qa/$qaKey' as const,
      params: { ws, projectKey, qaKey: task.qaCaseKey },
      search: qaDetailSearch({
        tab: QA_DETAIL_TAB_DEFAULT,
        panel: { sheet: task.sheetId, row: task.id },
      }),
    };
  }
  return {
    to: '/w/$ws/p/$projectKey/qa/bugs/$bugKey' as const,
    params: { ws, projectKey, bugKey: task.key },
  };
}

function isBugTask(task: QaTask): task is QaBugTask {
  return (
    task.kind === QaTaskKind.enum.fix || task.kind === QaTaskKind.enum.reverify
  );
}

function TaskTitle({ task }: { task: QaTask }) {
  if (!isBugTask(task)) {
    return (
      <span className="truncate font-semibold text-text">
        {mentionPlainText(task.title) || task.key}
      </span>
    );
  }
  return (
    <>
      <Badge tone={QA_BUG_KIND_TONE[task.bugKind]}>
        {QA_BUG_KIND_LABEL[task.bugKind]}
      </Badge>
      <QaBugTitle item={task} className="min-w-0 font-semibold" />
    </>
  );
}

function StatusCell({ task }: { task: QaTask }) {
  const status = qaTaskStatus(task);
  return (
    <div className="flex items-center gap-1">
      <Badge tone={status.tone}>{status.label}</Badge>
      {isBugTask(task) &&
        task.reopened &&
        task.status === QaBugStatus.enum.awaiting_fix && (
          <Badge tone="danger">{QA_BUG_REOPENED}</Badge>
        )}
    </div>
  );
}

function QaTaskRow({
  task,
  ws,
  projectKey,
}: {
  task: QaTask;
  ws: string;
  projectKey: string;
}) {
  const navigate = useNavigate();
  const link = taskLink(task, ws, projectKey);
  const progress = qaTaskProgress(task);
  const onRowClick = (event: MouseEvent<HTMLTableRowElement>) => {
    if (!(event.target as HTMLElement).closest('a')) {
      void navigate(link);
    }
  };
  return (
    <tr className="cursor-pointer hover:bg-surface-hover" onClick={onRowClick}>
      <td className="max-w-20 truncate text-text-secondary" title={task.key}>
        {task.key}
      </td>
      <td className="max-w-0">
        <Link
          {...link}
          className={cx(
            'flex min-w-0 items-center gap-2 rounded-sm',
            FOCUS_RING,
          )}
        >
          <TaskTitle task={task} />
        </Link>
      </td>
      <td>
        <Badge tone={QA_TASK_TONE[task.kind]}>{QA_TASK_LABEL[task.kind]}</Badge>
      </td>
      <td>
        <StatusCell task={task} />
      </td>
      <td className="max-w-32 truncate text-text-secondary" title={progress}>
        {progress}
      </td>
      <td className="whitespace-nowrap text-text-secondary">
        {task.qaCaseKey ?? QA_EMPTY_LABEL}
      </td>
      <td>
        <span className="flex items-center gap-1.5 whitespace-nowrap text-text-secondary">
          <Avatar aria-hidden name={task.requestedBy.name} size={20} />
          {task.requestedBy.name}
        </span>
      </td>
      <td className="whitespace-nowrap text-text-tertiary">
        {qaTaskRecent(task)}
      </td>
    </tr>
  );
}

/** L12 할 일 표, 누르면 QA 건, TC 상세 패널, 리포트로 이동 */
export function QaTaskTable({
  items,
  ws,
  projectKey,
}: {
  items: readonly QaTask[];
  ws: string;
  projectKey: string;
}) {
  return (
    <SettingsTable label="내 할 일" columns={COLUMNS}>
      {items.map((task) => (
        <QaTaskRow
          key={`${task.kind}:${task.id}`}
          task={task}
          ws={ws}
          projectKey={projectKey}
        />
      ))}
    </SettingsTable>
  );
}
