import {
  type DevDocFilter,
  DevDocStatus,
  type ProjectRepository,
  showsRepositorySplit,
} from '@polaris/schema';
import { ChevronDown } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { toggled } from '@/features/dev-docs/filters/lib/filter';
import { DEV_DOC_STATUS_LABEL } from '@/features/dev-docs/lib/status';
import { Badge, type BadgeTone, cx, Popover } from '@/ui';
import type { PopoverTriggerProps } from '@/ui/Popover';
import { FOCUS_RING } from '@/ui/focus';

const POPOVER_LABEL = '트리 필터';
const SECTION_CLASS =
  'px-2 pt-2 pb-1 text-caption font-medium text-text-tertiary';
const OPTION_CLASS =
  'flex h-8 cursor-pointer items-center gap-2 rounded-control px-2 text-body-sm text-text hover:bg-surface-hover';
const CHIP_CLASS = cx(
  FOCUS_RING,
  'inline-flex h-6 items-center gap-0.5 rounded-full border px-2 text-caption [&_svg]:size-3',
);
const CHIP_ACTIVE =
  'border-border-accent bg-accent-subtle font-medium text-text-accent';
const CHIP_IDLE =
  'border-border-subtle text-text-secondary hover:bg-surface-hover';

/** D04 상태 칩 색(todo neutral · in-progress info · done success) */
const STATUS_TONE: Readonly<Record<DevDocStatus, BadgeTone>> = {
  todo: 'neutral',
  in_progress: 'info',
  done: 'success',
};

function Chip({
  trigger,
  active,
  children,
}: {
  trigger: PopoverTriggerProps;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      {...trigger}
      className={cx(CHIP_CLASS, active ? CHIP_ACTIVE : CHIP_IDLE)}
    >
      {children}
      <ChevronDown aria-hidden />
    </button>
  );
}

function Check({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label className={OPTION_CLASS}>
      <input type="checkbox" checked={checked} onChange={onChange} />
      {children}
    </label>
  );
}

function ScopeOptions({
  mine,
  onChange,
}: {
  mine: boolean;
  onChange: (mine: boolean) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className={SECTION_CLASS}>담당</legend>
      {[
        { value: true, label: '내 담당' },
        { value: false, label: '전체' },
      ].map(({ value, label }) => (
        <label key={label} className={OPTION_CLASS}>
          <input
            type="radio"
            name={name}
            checked={mine === value}
            onChange={() => onChange(value)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

interface FilterOptionsProps {
  filter: DevDocFilter;
  set: (patch: Partial<DevDocFilter>) => void;
  repositories: readonly ProjectRepository[];
}

function FilterOptions({ filter, set, repositories }: FilterOptionsProps) {
  return (
    <div className="flex w-56 flex-col">
      <ScopeOptions mine={filter.mine} onChange={(mine) => set({ mine })} />
      <fieldset>
        <legend className={SECTION_CLASS}>문서 상태</legend>
        {DevDocStatus.options.map((status) => (
          <Check
            key={status}
            checked={filter.statuses.includes(status)}
            onChange={() => set({ statuses: toggled(filter.statuses, status) })}
          >
            <Badge tone={STATUS_TONE[status]} dot>
              {DEV_DOC_STATUS_LABEL[status]}
            </Badge>
          </Check>
        ))}
      </fieldset>
      {showsRepositorySplit(repositories.length) && (
        <fieldset>
          <legend className={SECTION_CLASS}>레포</legend>
          {repositories.map(({ id, alias, fullName }) => (
            <Check
              key={id}
              checked={filter.repositoryIds.includes(id)}
              onChange={() =>
                set({ repositoryIds: toggled(filter.repositoryIds, id) })
              }
            >
              {`${alias} · ${fullName}`}
            </Check>
          ))}
        </fieldset>
      )}
      <fieldset className="mt-1 border-t border-border-subtle">
        <legend className={SECTION_CLASS}>브랜치 폴더</legend>
        <Check
          checked={filter.showArchived}
          onChange={() => set({ showArchived: !filter.showArchived })}
        >
          보관된 폴더 보기
        </Check>
      </fieldset>
    </div>
  );
}

export interface DevDocFilterBarProps {
  filter: DevDocFilter;
  onChange: (next: DevDocFilter) => void;
  repositories: readonly ProjectRepository[];
}

/**
 * D04 트리 필터: `내 담당 ▾` · `상태 ▾` · `레포 ▾`(2개 이상일 때만) 칩. 어느 칩을 눌러도 한 팝오버에 모든 필터가 열린다.
 * 담당은 라디오, 상태 · 레포는 여러 개 체크(고르지 않으면 전체), 보관된 폴더 보기. 적용 중인 칩은 파란 테두리
 */
export function DevDocFilterBar({
  filter,
  onChange,
  repositories,
}: DevDocFilterBarProps) {
  const set = (patch: Partial<DevDocFilter>) =>
    onChange({ ...filter, ...patch });
  const split = showsRepositorySplit(repositories.length);
  return (
    <Popover
      role="dialog"
      label={POPOVER_LABEL}
      trigger={(trigger) => (
        <div
          role="group"
          aria-label={POPOVER_LABEL}
          className="flex flex-wrap gap-1.5 px-1 pb-2"
        >
          <Chip trigger={trigger} active={filter.mine}>
            {filter.mine ? '내 담당' : '전체'}
          </Chip>
          <Chip trigger={trigger} active={filter.statuses.length > 0}>
            상태
          </Chip>
          {split && (
            <Chip trigger={trigger} active={filter.repositoryIds.length > 0}>
              레포
            </Chip>
          )}
        </div>
      )}
    >
      <FilterOptions filter={filter} set={set} repositories={repositories} />
    </Popover>
  );
}
