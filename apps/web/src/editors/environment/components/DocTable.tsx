import { Trash2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { cx, IconButton } from '@/ui';

export interface DocTableColumn {
  readonly label: string;
  /** 너비 클래스. 없으면 남는 폭 */
  readonly width?: string;
}

export interface DocTableProps {
  label: string;
  columns: readonly DocTableColumn[];
  children: ReactNode;
}

const ACTION_LABEL = '동작';

/** 환경 · 환경 변수 표(D15). 마지막 칸은 줄 지우기 */
export function DocTable({ label, columns, children }: DocTableProps) {
  return (
    <div className="overflow-x-auto rounded-control border border-border-subtle">
      <table
        aria-label={label}
        className="w-full min-w-150 table-fixed text-left text-body-sm"
      >
        <thead className="bg-surface-subtle text-caption text-text-secondary">
          <tr>
            {columns.map((column) => (
              <th
                key={column.label}
                className={cx(
                  'border-b border-border-subtle px-2 py-2 font-medium first:pl-3',
                  column.width,
                )}
              >
                {column.label}
              </th>
            ))}
            <th className="w-10 border-b border-border-subtle">
              <span className="sr-only">{ACTION_LABEL}</span>
            </th>
          </tr>
        </thead>
        <tbody className="[&_td]:px-1 [&_td]:py-1 [&_td]:align-top [&_td]:first:pl-2 [&_tr]:border-b [&_tr]:border-border-subtle [&_tr:last-child]:border-b-0">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export interface DocTableRowProps {
  name: string;
  /** 링크로 연 줄: 강조하고 보이는 곳으로 옮긴다 */
  focused: boolean;
  onDelete: () => void;
  children: ReactNode;
}

/** 표 한 줄. 지우면 ⌘Z로 되돌린다 */
export function DocTableRow({
  name,
  focused,
  onDelete,
  children,
}: DocTableRowProps) {
  const row = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    if (focused) {
      row.current?.scrollIntoView({ block: 'center' });
    }
  }, [focused]);
  return (
    <tr
      ref={row}
      aria-current={focused || undefined}
      className={focused ? 'bg-surface-selected' : undefined}
    >
      {children}
      <td>
        <IconButton
          label={`${name} 지우기`}
          icon={<Trash2 aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={onDelete}
        />
      </td>
    </tr>
  );
}
