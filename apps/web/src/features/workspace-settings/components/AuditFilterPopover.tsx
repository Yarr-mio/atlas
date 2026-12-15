import { AuditAction, type Member } from '@polaris/schema';
import { Funnel } from 'lucide-react';
import { Button, Popover, Select } from '@/ui';
import {
  activeAuditFilterCount,
  type AuditFilter,
  AUDIT_PERIOD_LABEL,
  AuditPeriod,
  NO_AUDIT_FILTER,
} from '@/features/workspace-settings/lib/audit-filter';
import { auditActionLabel } from '@/features/workspace-settings/lib/format';

/** Select의 "전체" 값. 필터에서는 null */
const ALL = '';
const ACTIONS = Object.values(AuditAction);
const PERIODS = Object.values(AuditPeriod);
const isAction = (value: string): value is AuditAction =>
  ACTIONS.some((action) => action === value);

const ACTION_OPTIONS = [
  { value: ALL, label: '모든 동작' },
  ...ACTIONS.map((action) => ({
    value: action,
    label: auditActionLabel(action),
  })),
];
const PERIOD_OPTIONS = PERIODS.map((period) => ({
  value: period,
  label: AUDIT_PERIOD_LABEL[period],
}));

function actorOptions(members: Member[]) {
  return [
    { value: ALL, label: '모든 사람' },
    ...members.map((member) => ({ value: member.userId, label: member.name })),
  ];
}

export interface AuditFilterPopoverProps {
  filter: AuditFilter;
  members: Member[];
  onChange: (filter: AuditFilter) => void;
}

function AuditFilterFields({
  filter,
  members,
  onChange,
}: AuditFilterPopoverProps) {
  return (
    <>
      <Select
        label="사람"
        value={filter.actor ?? ALL}
        options={actorOptions(members)}
        onChange={(value) =>
          onChange({ ...filter, actor: value === ALL ? null : value })
        }
      />
      <Select
        label="동작"
        value={filter.action ?? ALL}
        options={ACTION_OPTIONS}
        onChange={(value) =>
          onChange({ ...filter, action: isAction(value) ? value : null })
        }
      />
      <Select
        label="기간"
        value={filter.period}
        options={PERIOD_OPTIONS}
        onChange={(period) => onChange({ ...filter, period })}
      />
    </>
  );
}

/** F07 표 위 `필터`: 사람 · 동작 · 기간. 고르면 바로 목록에 반영한다 */
export function AuditFilterPopover(props: AuditFilterPopoverProps) {
  const count = activeAuditFilterCount(props.filter);
  return (
    <Popover
      role="dialog"
      label="감사 로그 필터"
      className="w-64 p-3"
      trigger={(trigger) => (
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Funnel aria-hidden />}
          {...trigger}
        >
          {count > 0 ? `필터 ${count}` : '필터'}
        </Button>
      )}
    >
      <div className="flex flex-col gap-3">
        <AuditFilterFields {...props} />
        <Button
          variant="ghost"
          size="sm"
          className="self-end"
          disabled={count === 0}
          onClick={() => props.onChange(NO_AUDIT_FILTER)}
        >
          초기화
        </Button>
      </div>
    </Popover>
  );
}
