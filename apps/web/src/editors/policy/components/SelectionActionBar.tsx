import {
  SELECTION_BAR_LABEL,
  type SelectionAction,
} from '@/editors/policy/lib/selection-actions';
import { Button } from '@/ui';

export interface SelectionActionBarProps {
  actions: readonly SelectionAction[];
}

/** 선택 동작 막대(POL-22 · 23). 표 카드 바로 위 왼쪽에 뜬다(R-6) */
export function SelectionActionBar({ actions }: SelectionActionBarProps) {
  if (actions.length === 0) {
    return null;
  }
  return (
    <div
      role="toolbar"
      aria-label={SELECTION_BAR_LABEL}
      onPointerDown={(event) => event.stopPropagation()}
      className="nodrag nopan absolute bottom-full left-0 mb-2 flex items-center gap-1 rounded-control border border-border-subtle bg-surface p-1 whitespace-nowrap shadow-popover"
    >
      {actions.map((action) => (
        <Button
          key={action.label}
          size="sm"
          variant={action.danger ? 'danger' : 'ghost'}
          disabled={action.disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={action.run}
        >
          {action.label}
        </Button>
      ))}
    </div>
  );
}
