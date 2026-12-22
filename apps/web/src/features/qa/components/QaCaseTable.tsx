import type { QaCase } from '@polaris/schema';
import { Link, useNavigate } from '@tanstack/react-router';
import type { MouseEvent } from 'react';
import { useQaTcCounts } from '@/features/qa/hooks/use-qa-tc-counts';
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
  { label: '키', width: 'w-20' },
  { label: '제목' },
  { label: '상태', width: 'w-32' },
  { label: '규모', width: 'w-28' },
  { label: '담당', width: 'w-36' },
  { label: 'TC', width: 'w-36' },
  { label: '열린 버그', width: 'w-24' },
  { label: '마감', width: 'w-20' },
];

/** 버그 리포트 없음, 열린 버그 수 0 */
const OPEN_BUG_COUNT = 0;

function detailLink(ws: string, projectKey: string, qaKey: string) {
  return {
    to: '/w/$ws/p/$projectKey/qa/$qaKey' as const,
    params: { ws, projectKey, qaKey },
    search: {},
  };
}

function countLabel(count: number | undefined): string {
  return count === undefined ? '' : String(count);
}

function QaCaseRow({
  item,
  ws,
  projectKey,
  tcCount,
}: {
  item: QaCase;
  ws: string;
  projectKey: string;
  tcCount: number | undefined;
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
      <td className="text-text-secondary">{item.key}</td>
      <td>
        <Link
          {...link}
          aria-label={`${item.key} ${item.name}`}
          className={cx('font-semibold text-text', FOCUS_RING)}
        >
          {item.name}
        </Link>
      </td>
      <td>
        <Badge tone={QA_STATUS_TONE[item.status]} dot>
          {QA_STATUS_LABEL[item.status]}
        </Badge>
      </td>
      <td className="text-text-secondary">{QA_SCALE_LABEL[item.scale]}</td>
      <td>
        <span className="flex items-center gap-1.5 text-text-secondary">
          {item.assignees[0] && (
            <Avatar aria-hidden name={item.assignees[0].name} size={20} />
          )}
          {assignee}
        </span>
      </td>
      <td className="text-text-secondary">{countLabel(tcCount)}</td>
      <td className="text-text-secondary">{OPEN_BUG_COUNT}</td>
      <td className="text-text-secondary">{dueOnLabel(item.dueOn)}</td>
    </tr>
  );
}

export interface QaCaseTableProps {
  items: readonly QaCase[];
  ws: string;
  projectKey: string;
  projectId: string | undefined;
}

/** L01 QA 건 표이며 제목 링크와 행 클릭으로 상세 이동 */
export function QaCaseTable({
  items,
  ws,
  projectKey,
  projectId,
}: QaCaseTableProps) {
  const counts = useQaTcCounts(ws, projectKey, projectId, items);
  return (
    <SettingsTable label="QA 건" columns={COLUMNS}>
      {items.map((item, index) => (
        <QaCaseRow
          key={item.id}
          item={item}
          ws={ws}
          projectKey={projectKey}
          tcCount={counts[index]?.data}
        />
      ))}
    </SettingsTable>
  );
}
