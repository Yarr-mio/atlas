import type { QaCase } from '@polaris/schema';
import {
  assigneeLabel,
  dueOnLabel,
  QA_SCALE_LABEL,
  QA_STATUS_LABEL,
  QA_STATUS_TONE,
} from '@/features/qa/lib/labels';
import { Avatar, Badge, SettingsTable, type TableColumn } from '@/ui';

const COLUMNS: TableColumn[] = [
  { label: '제목' },
  { label: '상태', width: 'w-32' },
  { label: '규모', width: 'w-28' },
  { label: '담당', width: 'w-36' },
  { label: '마감', width: 'w-20' },
];

function QaCaseRow({ item }: { item: QaCase }) {
  const assignee = assigneeLabel(item.assignees);
  return (
    <tr>
      <td>
        <span className="flex flex-col gap-0.5">
          <span className="text-caption text-text-tertiary">{item.key}</span>
          <span className="font-semibold text-text">{item.name}</span>
        </span>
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
}

/** L01 QA 건 표. 행은 상세가 생기기 전에는 누르지 않는다 */
export function QaCaseTable({ items }: QaCaseTableProps) {
  return (
    <SettingsTable label="QA 건" columns={COLUMNS}>
      {items.map((item) => (
        <QaCaseRow key={item.id} item={item} />
      ))}
    </SettingsTable>
  );
}
