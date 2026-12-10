import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface SwitchProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

/** 켜기 · 끄기 토글 (F08 에이전트) */
export function Switch({ label, checked, disabled, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed',
        checked ? 'bg-accent' : 'bg-border-strong',
        FOCUS_RING,
      )}
    >
      <span
        aria-hidden
        className={cx(
          'absolute top-0.5 left-0.5 size-4 rounded-full bg-surface shadow-card transition-transform',
          checked && 'translate-x-4',
        )}
      />
    </button>
  );
}
