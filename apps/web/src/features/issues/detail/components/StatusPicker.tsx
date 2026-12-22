import {
  ISSUE_BLOCKED_REASON_MAX,
  IssueStatus,
  type IssueStatus as Status,
} from '@polaris/schema';
import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { ISSUE_STATUS_TONE } from '@/features/issues/detail/lib/issue-display';
import { moveMenuFocus } from '@/ui/menu-navigation';
import { Checkbox } from '@/ui/Choice';
import { Badge, Input, Popover } from '@/ui';

const LABEL = '상태';
const BLOCKED = 'blocked로 표시';
const REASON = '막힌 사유';
const ENTER = 'Enter';
const OPTION_SELECTOR = '[role="menuitemradio"], input';

export interface StatusPickerProps {
  status: Status;
  blocked: boolean;
  blockedReason: string | null;
  onStatus: (status: Status) => void;
  onBlocked: (blocked: boolean, reason: string | null) => void;
}

/** 막힘 표시와 사유(G07 아래 칸). 사유는 Enter · 포커스를 잃으면 저장 */
function BlockedFields({
  blocked,
  blockedReason,
  onBlocked,
}: Pick<StatusPickerProps, 'blocked' | 'blockedReason' | 'onBlocked'>) {
  const [reason, setReason] = useState(blockedReason ?? '');
  const commit = () => {
    const next = reason.trim() === '' ? null : reason.trim();
    if (next !== blockedReason) {
      onBlocked(true, next);
    }
  };
  return (
    <div className="flex flex-col gap-1 border-t border-border-subtle p-1 pt-2">
      <Checkbox
        checked={blocked}
        onChange={(event) => onBlocked(event.currentTarget.checked, null)}
      >
        {BLOCKED}
      </Checkbox>
      {blocked && (
        <Input
          aria-label={REASON}
          placeholder={REASON}
          value={reason}
          maxLength={ISSUE_BLOCKED_REASON_MAX}
          onChange={(event) => setReason(event.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === ENTER && !event.nativeEvent.isComposing) {
              event.preventDefault();
              commit();
            }
          }}
        />
      )}
    </div>
  );
}

/** G07 이슈 상태 드롭다운: 6단계 + `blocked로 표시`(사유) */
export function StatusPicker(props: StatusPickerProps) {
  const { status, blocked, onStatus } = props;
  return (
    <Popover
      role="dialog"
      label={LABEL}
      onKeyDown={(event) => moveMenuFocus(event, OPTION_SELECTOR)}
      trigger={(trigger) => (
        <button
          type="button"
          aria-label={`${LABEL}: ${status}`}
          className="inline-flex items-center gap-1 rounded-sm"
          {...trigger}
        >
          <Badge tone={ISSUE_STATUS_TONE[status]} dot>
            {status}
          </Badge>
          {blocked && <Badge tone="danger">blocked</Badge>}
          <ChevronDown aria-hidden className="size-4 text-icon-subtle" />
        </button>
      )}
    >
      {(close) => (
        <div className="flex w-60 flex-col p-1">
          <div role="menu" aria-label={LABEL} className="flex flex-col">
            {IssueStatus.options.map((option) => (
              <button
                key={option}
                type="button"
                role="menuitemradio"
                aria-checked={option === status}
                className="flex h-8 items-center justify-between rounded-sm px-2 hover:bg-surface-hover focus-visible:bg-surface-hover"
                onClick={() => {
                  if (option !== status) {
                    onStatus(option);
                  }
                  close();
                }}
              >
                <Badge tone={ISSUE_STATUS_TONE[option]} dot>
                  {option}
                </Badge>
                {option === status && (
                  <Check aria-hidden className="size-4 text-icon-accent" />
                )}
              </button>
            ))}
          </div>
          <BlockedFields key={props.blockedReason ?? ''} {...props} />
        </div>
      )}
    </Popover>
  );
}
