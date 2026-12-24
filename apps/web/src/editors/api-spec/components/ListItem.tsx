import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface ListItemProps {
  id: string;
  selected: boolean;
  /** 배지와 이름 */
  children: ReactNode;
}

/** 목록 한 줄. 이름이 겹치면 경고 표시를 붙인다 */
export function ListItem({ id, selected, children }: ListItemProps) {
  const { open, duplicates } = useApiSpec();
  return (
    <li>
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={() => open(id)}
        className={cx(
          'flex h-8 w-full items-center gap-2 rounded-control px-2 text-left text-body-sm text-text',
          selected ? 'bg-surface-selected' : 'hover:bg-surface-hover',
          FOCUS_RING,
        )}
      >
        {children}
        {duplicates.has(id) && (
          <TriangleAlert
            role="img"
            aria-label="이름 겹침"
            className="ml-auto size-4 shrink-0 text-status-warning-dot"
          />
        )}
      </button>
    </li>
  );
}
