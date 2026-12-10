import type { ReactNode } from 'react';

export interface SettingsTableProps {
  label: string;
  columns: string[];
  children: ReactNode;
}

/** 팀 설정 탭의 흰 카드 표 */
export function SettingsTable({
  label,
  columns,
  children,
}: SettingsTableProps) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface">
      <table aria-label={label} className="w-full text-left text-body-sm">
        <thead className="border-b border-border-subtle bg-surface-subtle text-caption text-text-tertiary">
          <tr>
            {columns.map((column, index) => (
              <th
                key={`${column}-${index}`}
                className="px-4 py-2.5 font-normal"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:px-4 [&_td]:py-2.5 [&_tr]:border-b [&_tr]:border-border-subtle [&_tr:last-child]:border-b-0">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function EmptyRow({
  span,
  children,
}: {
  span: number;
  children: ReactNode;
}) {
  return (
    <tr>
      <td colSpan={span} className="text-center text-text-tertiary">
        {children}
      </td>
    </tr>
  );
}
