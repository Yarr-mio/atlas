import type { ReactNode } from 'react';
import { CELL_BUTTON_CLASS } from '@/editors/environment/components/cell-button';

export interface ToggleCellProps {
  label: string;
  on: boolean;
  onToggle: (on: boolean) => void;
  /** 지금 값의 모양(예 · 아니오, 비밀 배지) */
  children: ReactNode;
}

/** 켜고 끄는 표 칸(필수 · 비밀) */
export function ToggleCell({ label, on, onToggle, children }: ToggleCellProps) {
  return (
    <td>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={on}
        onClick={() => onToggle(!on)}
        className={CELL_BUTTON_CLASS}
      >
        {children}
      </button>
    </td>
  );
}
