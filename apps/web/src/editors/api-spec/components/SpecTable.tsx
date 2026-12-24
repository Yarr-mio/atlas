import type { ReactNode } from 'react';
import { cx } from '@/ui';

export interface SpecTableProps {
  /** 줄마다 끝에 RemoveCell이 있다 */
  removable?: boolean;
  label: string;
  /** 열 이름 */
  columns: readonly string[];
  children: ReactNode;
}

/** 필드 · 매개변수 · 에러 코드 표의 테두리와 머리(D12) */
export function SpecTable({
  removable = false,
  label,
  columns,
  children,
}: SpecTableProps) {
  return (
    <div className="overflow-x-auto rounded-control border border-border">
      <table aria-label={label} className="w-full border-collapse text-body-sm">
        <thead className="bg-surface-subtle text-text-secondary">
          <tr>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className="h-8 px-3 text-left text-caption font-medium whitespace-nowrap"
              >
                {column}
              </th>
            ))}
            {removable && <td />}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export const ROW_CLASS = 'group border-t border-border-subtle';

export interface CellProps {
  /** 남는 너비를 모두 갖는 설명 열 */
  wide?: boolean;
  /** 남는 너비를 둘이 나누는 열(메시지 · 처리) */
  half?: boolean;
  children?: ReactNode;
}

export function Cell({ wide = false, half = false, children }: CellProps) {
  return (
    <td
      className={cx(
        'h-9 px-3 py-1.5 align-top',
        wide && 'w-full',
        half && 'w-1/2',
      )}
    >
      {children}
    </td>
  );
}

/** 줄 끝의 지우기 자리. 옆 칸을 누르다 줄을 지우지 않게 제 열을 갖는다 */
export function RemoveCell({ children }: { children: ReactNode }) {
  return (
    <td className="pr-1 align-top">
      <div className="flex h-9 items-center">{children}</div>
    </td>
  );
}
