import type { QaCase } from '@polaris/schema';
import { Link, useNavigate } from '@tanstack/react-router';
import type { MouseEvent } from 'react';
import {
  assigneeLabel,
  dueOnLabel,
  QA_SCALE_LABEL,
  QA_STATUS_LABEL,
  QA_STATUS_TONE,
} from '@/features/qa/lib/labels';
import { Avatar, Badge, cx, SettingsTable, type TableColumn } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const COLUMNS: TableColumn[] = [
  { label: '제목' },
  { label: '상태', width: 'w-32' },
  { label: '규모', width: 'w-28' },
  { label: '담당', width: 'w-36' },
  { label: '마감', width: 'w-20' },
];

function detailLink(ws: string, projectKey: string, qaKey: string) {
  return {
    to: '/w/$ws/p/$projectKey/qa/$qaKey' as const,
    params: { ws, projectKey, qaKey },
    search: {},
  };
}

function QaCaseRow({
  item,
  ws,
  projectKey,
}: {
  item: QaCase;
  ws: string;
  projectKey: string;
}) {
  const assignee = assigneeLabel(item.assignees);
  const navigate = useNavigate();
  const link = detailLink(ws, projectKey, item.key);
  const open = () => {
    void navigate(link);
  };
  const onRowClick = (event: MouseEvent<HTMLTableRowElement>) => {
    if ((event.target as HTMLElement).closest('a')) {
      return;
    }
    open();
  };
  return (
    <tr className="cursor-pointer hover:bg-surface-hover" onClick={onRowClick}>
      <td>
        <Link
          {...link}
          aria-label={`${item.key} ${item.name}`}
          className={cx('flex flex-col gap-0.5', FOCUS_RING)}
        >
          <span className="text-caption text-text-tertiary">{item.key}</span>
          <span className="font-semibold text-text">{item.name}</span>
        </Link>
      </td>
      <td>
        <Badge tone={QA_STATUS_TONE[item.status]} dot>
          {QA_STATUS_LABEL[item.status]}
        </Badge>
      </td>
      <td>
        <Badge tone="neutral">{QA_SCALE_LABEL[item.scale]}</Badge>
      </td>
      <td>
        <span className="flex items-center gap-1.5 text-text-secondary">
          {item.assignees[0] && (
            <Avatar aria-hidden name={item.assignees[0].name} size={20} />
          )}
          {assignee}
        </span>
      </td>
      <td className="text-text-secondary">{dueOnLabel(item.dueOn)}</td>
    </tr>
  );
}

export interface QaCaseTableProps {
  items: readonly QaCase[];
  ws: string;
  projectKey: string;
}

/** L01 QA 건 표이며 번호/이름은 링크이며 행 클릭으로도 상세 이동 */
export function QaCaseTable({ items, ws, projectKey }: QaCaseTableProps) {
  return (
    <SettingsTable label="QA 건" columns={COLUMNS}>
      {items.map((item) => (
        <QaCaseRow key={item.id} item={item} ws={ws} projectKey={projectKey} />
      ))}
    </SettingsTable>
  );
}
