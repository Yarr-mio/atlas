import { cx } from '@/ui';

const DiffKind = { Before: 'before', After: 'after' } as const;
type DiffKind = (typeof DiffKind)[keyof typeof DiffKind];

const DIFF_STYLE: Record<
  DiffKind,
  { label: string; sign: string; tone: string }
> = {
  [DiffKind.Before]: {
    label: '변경 전',
    sign: '−',
    tone: 'bg-status-danger-bg text-status-danger-fg',
  },
  [DiffKind.After]: {
    label: '변경 후',
    sign: '+',
    tone: 'bg-status-success-bg text-status-success-fg',
  },
};

/** 이전(빨강) · 제안(초록) 전체 내용 한 칸(피그마 Diff/Line, C14-3). 줄바꿈을 그대로 둔다 */
export function ProposalDiffLine({
  kind,
  text,
}: {
  kind: DiffKind;
  text: string;
}) {
  const { label, sign, tone } = DIFF_STYLE[kind];
  return (
    <div
      role="group"
      aria-label={label}
      className={cx(
        'flex items-start gap-1.5 rounded-sm px-2.5 py-2 text-body-sm',
        tone,
      )}
    >
      <span aria-hidden className="shrink-0 font-medium">
        {sign}
      </span>
      <p className="min-w-0 flex-1 break-words whitespace-pre-wrap">{text}</p>
    </div>
  );
}
