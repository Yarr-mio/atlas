import { Button } from '@/ui';

export interface QaPickChipProps {
  label: string;
  removeLabel: string;
  onRemove: () => void;
}

/** 고른 항목이며 마우스를 올리면 빼기 */
export function QaPickChip({ label, removeLabel, onRemove }: QaPickChipProps) {
  return (
    <span
      aria-label={label}
      className="group relative inline-flex items-center rounded-sm bg-surface-muted py-0.5 pr-2 pl-2 text-body-sm"
    >
      {label}
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-sm bg-surface-muted/80 opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
        <Button
          variant="ghost"
          size="sm"
          aria-label={removeLabel}
          onClick={onRemove}
        >
          빼기
        </Button>
      </span>
    </span>
  );
}
