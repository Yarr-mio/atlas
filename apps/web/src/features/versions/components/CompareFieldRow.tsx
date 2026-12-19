import type { VersionFieldChange } from '@polaris/schema';
import { ChevronRight } from 'lucide-react';
import { cx } from '@/ui';

const EMPTY_VALUE = '없음';

function Value({ text, tone }: { text: string | null; tone: string }) {
  return (
    <p
      className={cx(
        'min-w-0 flex-1 rounded-control px-3 py-2 text-body-sm whitespace-pre-wrap',
        text === null ? 'bg-surface-muted text-text-tertiary' : tone,
      )}
    >
      {text ?? EMPTY_VALUE}
    </p>
  );
}

/** 바뀐 칸 한 줄(C15-2): 칸 이름 · 이전 값 › 이후 값. 줄 · 칸 단위로만 칠한다 */
export function CompareFieldRow({ field }: { field: VersionFieldChange }) {
  return (
    <li aria-label={field.label} className="flex items-start gap-3">
      <span className="w-24 shrink-0 pt-2 text-body-sm text-text-tertiary">
        {field.label}
      </span>
      <Value
        text={field.before}
        tone="bg-status-danger-bg text-status-danger-fg"
      />
      <ChevronRight
        aria-hidden
        className="mt-2.5 size-4 shrink-0 text-icon-subtle"
      />
      <Value
        text={field.after}
        tone="bg-status-success-bg text-status-success-fg"
      />
    </li>
  );
}
