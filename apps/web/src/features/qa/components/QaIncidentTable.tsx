import { type QaIncident, QA_INCIDENT_TYPE_LABEL } from '@polaris/schema';
import { Link, useNavigate } from '@tanstack/react-router';
import type { MouseEvent } from 'react';
import { bugRecentLabel } from '@/features/qa/lib/bug-time';
import { QA_INCIDENT_TYPE_TONE } from '@/features/qa/lib/incident-labels';
import { Avatar, Badge, cx, SettingsTable, type TableColumn } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const COLUMNS: TableColumn[] = [
  { label: '키', width: 'w-20' },
  { label: '제목' },
  { label: '타입', width: 'w-40' },
  { label: '작성자', width: 'w-36' },
  { label: '최근', width: 'w-24' },
];

interface RowProps {
  item: QaIncident;
  ws: string;
  projectKey: string;
}

function QaIncidentRow({ item, ws, projectKey }: RowProps) {
  const navigate = useNavigate();
  const link = {
    to: '/w/$ws/p/$projectKey/qa/incidents/$incidentKey' as const,
    params: { ws, projectKey, incidentKey: item.key },
  };
  const onRowClick = (event: MouseEvent<HTMLTableRowElement>) => {
    if (!(event.target as HTMLElement).closest('a')) {
      void navigate(link);
    }
  };
  return (
    <tr className="cursor-pointer hover:bg-surface-hover" onClick={onRowClick}>
      <td className="text-text-secondary">{item.key}</td>
      <td>
        <Link
          {...link}
          aria-label={`${item.key} ${item.title}`}
          className={cx('font-medium break-words text-text', FOCUS_RING)}
        >
          {item.title}
        </Link>
      </td>
      <td>
        <Badge tone={QA_INCIDENT_TYPE_TONE[item.type]}>
          {QA_INCIDENT_TYPE_LABEL[item.type]}
        </Badge>
      </td>
      <td>
        <span className="flex items-center gap-2 text-text-secondary">
          <Avatar aria-hidden name={item.createdBy.name} size={20} />
          {item.createdBy.name}
        </span>
      </td>
      <td className="text-text-tertiary">{bugRecentLabel(item.updatedAt)}</td>
    </tr>
  );
}

export function QaIncidentTable({
  items,
  ws,
  projectKey,
}: Omit<RowProps, 'item'> & { items: readonly QaIncident[] }) {
  return (
    <SettingsTable columns={COLUMNS} label="장애 리포트">
      {items.map((item) => (
        <QaIncidentRow
          key={item.id}
          item={item}
          ws={ws}
          projectKey={projectKey}
        />
      ))}
    </SettingsTable>
  );
}
