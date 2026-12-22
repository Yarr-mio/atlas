import { DevDocStatus } from '@polaris/schema';
import { ChevronDown } from 'lucide-react';
import {
  DEV_DOC_STATUS_LABEL,
  DEV_DOC_STATUS_TONE,
} from '@/features/dev-docs/lib/status';
import { Badge, cx, Menu, MenuItem } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const LABEL = '상태';
const NONE_LABEL = '없음';

export interface StatusPickerProps {
  value: DevDocStatus | null;
  onChange: (status: DevDocStatus | null) => void;
}

/** 자유 속성 상태(D01): 상태 칩 + ▾를 누르면 고르기 메뉴. 없으면 "없음" */
export function StatusPicker({ value, onChange }: StatusPickerProps) {
  return (
    <Menu
      label={LABEL}
      trigger={(trigger) => (
        <button
          type="button"
          aria-label={`${LABEL} ${value ? DEV_DOC_STATUS_LABEL[value] : NONE_LABEL}`}
          {...trigger}
          className={cx(
            FOCUS_RING,
            'inline-flex items-center gap-1 rounded-full text-icon [&>svg]:size-3.5',
          )}
        >
          {value ? (
            <Badge tone={DEV_DOC_STATUS_TONE[value]} dot>
              {DEV_DOC_STATUS_LABEL[value]}
            </Badge>
          ) : (
            <span className="text-body-sm text-text-tertiary">
              {NONE_LABEL}
            </span>
          )}
          <ChevronDown aria-hidden />
        </button>
      )}
    >
      <MenuItem selected={value === null} onSelect={() => onChange(null)}>
        {NONE_LABEL}
      </MenuItem>
      {DevDocStatus.options.map((status) => (
        <MenuItem
          key={status}
          selected={value === status}
          onSelect={() => onChange(status)}
        >
          {DEV_DOC_STATUS_LABEL[status]}
        </MenuItem>
      ))}
    </Menu>
  );
}
