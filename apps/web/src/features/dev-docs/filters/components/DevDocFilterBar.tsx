import {
  DevDocStatus,
  type DevDocFilter,
  type ProjectRepository,
  showsRepositorySplit,
} from '@polaris/schema';
import { useId } from 'react';
import { DEV_DOC_STATUS_LABEL } from '@/features/dev-docs/lib/status';
import { cx, Select } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** Select 값은 문자열이라 "전체"를 따로 둔다 */
const ALL = 'all';
type AllOr<T extends string> = T | typeof ALL;

const SCOPE_CLASS = cx(
  FOCUS_RING,
  'h-7 flex-1 rounded-control px-2 text-body-sm text-text-secondary aria-pressed:bg-surface-selected aria-pressed:font-medium aria-pressed:text-text-accent [&:not([aria-pressed=true])]:hover:bg-surface-hover',
);

const STATUS_OPTIONS = [
  { value: ALL, label: '모든 상태' },
  ...DevDocStatus.options.map((status) => ({
    value: status,
    label: DEV_DOC_STATUS_LABEL[status],
  })),
] as const;

function ScopeToggle({
  mine,
  onChange,
}: {
  mine: boolean;
  onChange: (mine: boolean) => void;
}) {
  return (
    <div role="group" aria-label="담당 범위" className="flex gap-1">
      <button
        type="button"
        aria-pressed={mine}
        className={SCOPE_CLASS}
        onClick={() => onChange(true)}
      >
        내 담당
      </button>
      <button
        type="button"
        aria-pressed={!mine}
        className={SCOPE_CLASS}
        onClick={() => onChange(false)}
      >
        전체
      </button>
    </div>
  );
}

function ArchivedToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="flex items-center gap-2 px-1 text-body-sm text-text-secondary"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      보관된 폴더 보기
    </label>
  );
}

export interface DevDocFilterBarProps {
  filter: DevDocFilter;
  onChange: (next: DevDocFilter) => void;
  repositories: readonly ProjectRepository[];
}

/** D04 트리 필터: 내 담당 / 전체 · 상태 · 레포(2개 이상일 때만) · 보관된 폴더 보기 */
export function DevDocFilterBar({
  filter,
  onChange,
  repositories,
}: DevDocFilterBarProps) {
  const set = (patch: Partial<DevDocFilter>) =>
    onChange({ ...filter, ...patch });
  const repositoryValue = repositories.some(
    ({ id }) => id === filter.repositoryId,
  )
    ? (filter.repositoryId ?? ALL)
    : ALL;
  return (
    <div
      role="group"
      aria-label="트리 필터"
      className="flex flex-col gap-1.5 px-1 pb-2"
    >
      <ScopeToggle mine={filter.mine} onChange={(mine) => set({ mine })} />
      <div className="flex gap-1">
        <Select<AllOr<DevDocStatus>>
          label="상태"
          hideLabel
          size="sm"
          value={filter.status ?? ALL}
          options={STATUS_OPTIONS}
          onChange={(value) => set({ status: value === ALL ? null : value })}
        />
        {showsRepositorySplit(repositories.length) && (
          <Select<string>
            label="레포"
            hideLabel
            size="sm"
            value={repositoryValue}
            options={[
              { value: ALL, label: '모든 레포' },
              ...repositories.map(({ id, alias }) => ({
                value: id,
                label: alias,
              })),
            ]}
            onChange={(value) =>
              set({ repositoryId: value === ALL ? null : value })
            }
          />
        )}
      </div>
      <ArchivedToggle
        checked={filter.showArchived}
        onChange={(showArchived) => set({ showArchived })}
      />
    </div>
  );
}
