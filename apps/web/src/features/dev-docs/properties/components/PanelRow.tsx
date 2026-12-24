import type { ReactNode } from 'react';
import { ROW_CLASS } from '@/features/dev-docs/properties/lib/row-class';

/** 속성 패널 한 줄(D01): 왼쪽 이름표 · 오른쪽 값 */
export function PanelRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={ROW_CLASS}>
      <span className="text-text-tertiary">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
