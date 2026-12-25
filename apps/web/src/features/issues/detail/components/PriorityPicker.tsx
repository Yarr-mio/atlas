import { ISSUE_PRIORITY_LABEL, IssuePriority } from '@polaris/schema';
import { ChevronDown } from 'lucide-react';
import { ISSUE_PRIORITY_TONE } from '@/features/issues/detail/lib/issue-display';
import { Badge, Menu, MenuItem } from '@/ui';

const LABEL = '우선순위';

function PriorityBadge({ priority }: { priority: IssuePriority }) {
  return (
    <Badge tone={ISSUE_PRIORITY_TONE[priority]}>
      {ISSUE_PRIORITY_LABEL[priority]}
    </Badge>
  );
}

export interface PriorityPickerProps {
  priority: IssuePriority;
  onChange: (priority: IssuePriority) => void;
}

/** 우선순위 고르기: 상태(G07)와 같은 배지 + ⌄ 모양, 점 없이 글자만 */
export function PriorityPicker({ priority, onChange }: PriorityPickerProps) {
  return (
    <Menu
      label={LABEL}
      trigger={(trigger) => (
        <button
          type="button"
          aria-label={`${LABEL}: ${ISSUE_PRIORITY_LABEL[priority]}`}
          className="inline-flex items-center gap-1 rounded-sm"
          {...trigger}
        >
          <PriorityBadge priority={priority} />
          <ChevronDown aria-hidden className="size-4 text-icon-subtle" />
        </button>
      )}
    >
      {IssuePriority.options.map((option) => (
        <MenuItem
          key={option}
          selected={option === priority}
          onSelect={() => {
            if (option !== priority) {
              onChange(option);
            }
          }}
        >
          <PriorityBadge priority={option} />
        </MenuItem>
      ))}
    </Menu>
  );
}
