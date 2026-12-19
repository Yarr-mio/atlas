import { type VersionChange, VersionChangeKind } from '@polaris/schema';
import {
  ALL_CHANGES,
  CHANGE_KIND_LABEL,
  type CompareFilter,
  countByKind,
} from '@/features/versions/lib/compare-view';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const ALL_LABEL = '전체';

const CHANGE_KIND_DOT: Readonly<Record<VersionChangeKind, string>> = {
  added: 'bg-status-success-dot',
  updated: 'bg-status-info-dot',
  moved: 'bg-status-warning-dot',
  deleted: 'bg-status-danger-dot',
};

function Chip({
  label,
  count,
  pressed,
  dot,
  onClick,
}: {
  label: string;
  count: number;
  pressed: boolean;
  dot?: VersionChangeKind;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={count === 0 && !pressed}
      onClick={onClick}
      className={cx(
        'inline-flex h-6 items-center gap-1 rounded-full px-2 text-caption font-medium disabled:opacity-50',
        pressed
          ? 'bg-surface-inverse text-text-inverse'
          : 'bg-surface text-text-secondary inset-ring inset-ring-border hover:bg-surface-hover',
        FOCUS_RING,
      )}
    >
      {dot && (
        <span
          aria-hidden
          className={cx('size-1.5 rounded-full', CHANGE_KIND_DOT[dot])}
        />
      )}
      {label} {count}
    </button>
  );
}

/** 바뀐 곳 거르기 칩(C15-2): 전체 · 추가 · 변경 · 이동 · 삭제와 각 수 */
export function CompareKindFilter({
  changes,
  filter,
  onChange,
}: {
  changes: readonly VersionChange[];
  filter: CompareFilter;
  onChange: (filter: CompareFilter) => void;
}) {
  const counts = countByKind(changes);
  return (
    <div
      role="group"
      aria-label="바뀐 곳 거르기"
      className="flex flex-wrap items-center gap-1.5"
    >
      <Chip
        label={ALL_LABEL}
        count={changes.length}
        pressed={filter === ALL_CHANGES}
        onClick={() => onChange(ALL_CHANGES)}
      />
      {VersionChangeKind.options.map((kind) => (
        <Chip
          key={kind}
          label={CHANGE_KIND_LABEL[kind]}
          count={counts[kind]}
          pressed={filter === kind}
          dot={kind}
          onClick={() => onChange(kind)}
        />
      ))}
    </div>
  );
}
