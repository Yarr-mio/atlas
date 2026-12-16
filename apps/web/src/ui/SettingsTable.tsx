import type { ReactNode } from 'react';
import { cx } from '@/ui/cx';

export interface TableColumn {
  /** 비우면 화면에는 안 보이고 읽기 프로그램에 "동작"으로 읽힌다 */
  readonly label: string;
  /** 너비 클래스. 없으면 남는 폭을 나눠 갖는다 */
  readonly width?: string;
}

export interface SettingsTableProps {
  label: string;
  columns: readonly TableColumn[];
  children: ReactNode;
}

const ACTION_COLUMN = '동작';

/** 설정 · 휴지통의 흰 카드 표(피그마 F03 · F04 · F10): 머리 36px · 줄 52px */
export function SettingsTable({
  label,
  columns,
  children,
}: SettingsTableProps) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface">
      <table aria-label={label} className="w-full text-left text-body-sm">
        <thead className="bg-surface-subtle text-caption text-text-secondary">
          <tr>
            {columns.map((column, index) => (
              <th
                key={`${column.label}-${index}`}
                className={cx(
                  'h-9 border-b border-border px-4 font-medium',
                  column.width,
                )}
              >
                {column.label || (
                  <span className="sr-only">{ACTION_COLUMN}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:h-13 [&_td]:px-4 [&_tr]:border-b [&_tr]:border-border-subtle [&_tr:last-child]:border-b-0">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export interface EmptyRowProps {
  span: number;
  children: ReactNode;
}

/** 표가 비었을 때 한 줄 안내 */
export function EmptyRow({ span, children }: EmptyRowProps) {
  return (
    <tr>
      <td colSpan={span} className="text-center text-text-tertiary">
        {children}
      </td>
    </tr>
  );
}
