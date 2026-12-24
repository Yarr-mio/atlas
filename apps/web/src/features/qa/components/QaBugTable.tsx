import { QaBugStatus, type QaBugReport } from '@polaris/schema';
import { Avatar, Badge, SettingsTable, type TableColumn } from '@/ui';
import {
  QA_BUG_KIND_LABEL,
  QA_BUG_KIND_TONE,
  QA_BUG_REOPENED,
  QA_BUG_SEVERITY_LABEL,
  QA_BUG_SEVERITY_TONE,
  QA_BUG_STATUS_LABEL,
  QA_BUG_STATUS_TONE,
  QA_BUG_UNASSIGNED,
} from '@/features/qa/lib/bug-labels';
import { QaBugTitle } from '@/features/qa/components/QaBugTitle';
import { bugRecentLabel } from '@/features/qa/lib/bug-time';

const COLUMNS: TableColumn[] = [
  { label: '키', width: 'w-20' },
  { label: '제목' },
  { label: '기능 영역', width: 'w-36' },
  { label: '심각도', width: 'w-28' },
  { label: '상태', width: 'w-36' },
  { label: 'QA 건', width: 'w-20' },
  { label: '담당 개발자', width: 'w-28' },
  { label: '최근', width: 'w-20' },
];

function AssigneeCell({ name }: { name: string | undefined }) {
  if (!name) {
    return QA_BUG_UNASSIGNED;
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar aria-hidden name={name} size={20} />
      {name}
    </span>
  );
}

function QaBugRow({
  item,
  onOpen,
}: {
  item: QaBugReport;
  onOpen: (item: QaBugReport) => void;
}) {
  return (
    <tr
      className="cursor-pointer border-b border-border-subtle hover:bg-surface-hover"
      onClick={() => onOpen(item)}
    >
      <td className="px-3 py-3 text-body-sm text-text-secondary">{item.key}</td>
      <td className="px-3 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Badge tone={QA_BUG_KIND_TONE[item.kind]}>
            {QA_BUG_KIND_LABEL[item.kind]}
          </Badge>
          <QaBugTitle item={item} className="min-w-0 font-medium" />
        </div>
      </td>
      <td className="px-3 py-3 text-body-sm text-text-secondary">
        {item.featureArea ?? ''}
      </td>
      <td className="px-3 py-3">
        {item.severity && (
          <Badge tone={QA_BUG_SEVERITY_TONE[item.severity]}>
            {QA_BUG_SEVERITY_LABEL[item.severity]}
          </Badge>
        )}
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-wrap items-center gap-1">
          <Badge tone={QA_BUG_STATUS_TONE[item.status]}>
            {QA_BUG_STATUS_LABEL[item.status]}
          </Badge>
          {item.reopened && item.status === QaBugStatus.enum.awaiting_fix && (
            <Badge tone="danger">{QA_BUG_REOPENED}</Badge>
          )}
        </div>
      </td>
      <td className="px-3 py-3 text-body-sm text-text-secondary">
        {item.qaCaseKey ?? ''}
      </td>
      <td className="px-3 py-3 text-body-sm text-text-secondary">
        <AssigneeCell name={item.assignee?.name} />
      </td>
      <td className="px-3 py-3 text-body-sm text-text-tertiary">
        {bugRecentLabel(item.updatedAt)}
      </td>
    </tr>
  );
}

export function QaBugTable({
  items,
  onOpen,
}: {
  items: readonly QaBugReport[];
  onOpen: (item: QaBugReport) => void;
}) {
  return (
    <SettingsTable columns={COLUMNS} label="버그 리포트">
      {items.map((item) => (
        <QaBugRow key={item.id} item={item} onOpen={onOpen} />
      ))}
    </SettingsTable>
  );
}
