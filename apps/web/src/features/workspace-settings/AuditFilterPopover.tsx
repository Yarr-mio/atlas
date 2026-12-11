import { AuditAction, type Member } from '@polaris/schema';
import { Funnel } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { Button, Popover } from '@/ui';
import {
  activeAuditFilterCount,
  type AuditFilter,
  AUDIT_PERIOD_LABEL,
  AuditPeriod,
  NO_AUDIT_FILTER,
} from '@/features/workspace-settings/audit-filter';
import { auditActionLabel } from '@/features/workspace-settings/format';

/** select의 "전체" 값. 필터에서는 null */
const ALL = '';
const ACTIONS = Object.values(AuditAction);
const PERIODS = Object.values(AuditPeriod);
const isAction = (value: string): value is AuditAction =>
  ACTIONS.some((action) => action === value);
const isPeriod = (value: string): value is AuditPeriod =>
  PERIODS.some((period) => period === value);

function FilterField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-body-sm font-medium text-text">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 rounded-control border border-border bg-surface px-3 text-body text-text"
      >
        {children}
      </select>
    </div>
  );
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
      <FilterField
        label="사람"
        value={filter.actor ?? ALL}
        onChange={(value) =>
          onChange({ ...filter, actor: value === ALL ? null : value })
        }
      >
        <option value={ALL}>모든 사람</option>
        {members.map((member) => (
          <option key={member.userId} value={member.userId}>
            {member.name}
          </option>
        ))}
      </FilterField>
      <FilterField
        label="동작"
        value={filter.action ?? ALL}
        onChange={(value) =>
          onChange({ ...filter, action: isAction(value) ? value : null })
        }
      >
        <option value={ALL}>모든 동작</option>
        {ACTIONS.map((action) => (
          <option key={action} value={action}>
            {auditActionLabel(action)}
          </option>
        ))}
      </FilterField>
      <FilterField
        label="기간"
        value={filter.period}
        onChange={(value) =>
          onChange({
            ...filter,
            period: isPeriod(value) ? value : AuditPeriod.All,
          })
        }
      >
        {PERIODS.map((period) => (
          <option key={period} value={period}>
            {AUDIT_PERIOD_LABEL[period]}
          </option>
        ))}
      </FilterField>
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
