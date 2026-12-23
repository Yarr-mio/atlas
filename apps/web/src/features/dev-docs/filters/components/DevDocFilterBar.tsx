import {
  type DevDocFilter,
  DevDocStatus,
  type ProjectRepository,
  showsRepositorySplit,
  type UpdateDevDocFilterInput,
} from '@polaris/schema';
import { ChevronDown } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { toggleChange } from '@/features/dev-docs/filters/lib/filter';
import {
  DEV_DOC_STATUS_LABEL,
  DEV_DOC_STATUS_TONE,
} from '@/features/dev-docs/lib/status';
import { Badge, cx, Popover } from '@/ui';
import { Checkbox, Radio } from '@/ui/Choice';
import type { PopoverTriggerProps } from '@/ui/Popover';
import { FILTER_SECTION_CLASS, filterChipClass } from '@/ui/filter-chip';

const POPOVER_LABEL = '트리 필터';
/** 팝오버는 누른 칩이 아니라 칩 줄 왼쪽 아래에 연다(D04) */
const ROW_ANCHOR = '[anchor-name:--dev-doc-filter-row]';
const POPOVER_AT_ROW =
  '[position-anchor:--dev-doc-filter-row] [position-area:block-end_span-inline-end]';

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
    <button type="button" {...trigger} className={filterChipClass(active)}>
      {children}
      <ChevronDown aria-hidden />
    </button>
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
      <legend className={FILTER_SECTION_CLASS}>담당</legend>
      {[
        { value: true, label: '내 담당' },
        { value: false, label: '전체' },
      ].map(({ value, label }) => (
        <Radio
          key={label}
          name={name}
          checked={mine === value}
          onChange={() => onChange(value)}
        >
          {label}
        </Radio>
      ))}
    </fieldset>
  );
}

interface FilterOptionsProps {
  filter: DevDocFilter;
  onChange: (change: UpdateDevDocFilterInput) => void;
  repositories: readonly ProjectRepository[];
}

function FilterOptions({ filter, onChange, repositories }: FilterOptionsProps) {
  return (
    <div className="flex w-56 flex-col">
      <ScopeOptions
        mine={filter.mine}
        onChange={(mine) => onChange({ mine })}
      />
      <fieldset>
        <legend className={FILTER_SECTION_CLASS}>문서 상태</legend>
        {DevDocStatus.options.map((status) => (
          <Checkbox
            key={status}
            checked={filter.statuses.includes(status)}
            onChange={() =>
              onChange(
                toggleChange(filter.statuses.includes(status), {
                  statuses: [status],
                }),
              )
            }
          >
            <Badge tone={DEV_DOC_STATUS_TONE[status]} dot>
              {DEV_DOC_STATUS_LABEL[status]}
            </Badge>
          </Checkbox>
        ))}
      </fieldset>
      {showsRepositorySplit(repositories.length) && (
        <fieldset>
          <legend className={FILTER_SECTION_CLASS}>레포</legend>
          {repositories.map(({ id, alias, fullName }) => (
            <Checkbox
              key={id}
              checked={filter.repositoryIds.includes(id)}
              onChange={() =>
                onChange(
                  toggleChange(filter.repositoryIds.includes(id), {
                    repositoryIds: [id],
                  }),
                )
              }
            >
              {`${alias} · ${fullName}`}
            </Checkbox>
          ))}
        </fieldset>
      )}
      <fieldset className="mt-1 border-t border-border-subtle">
        <legend className={FILTER_SECTION_CLASS}>브랜치 폴더</legend>
        <Checkbox
          checked={filter.showArchived}
          onChange={() => onChange({ showArchived: !filter.showArchived })}
        >
          보관된 폴더 보기
        </Checkbox>
      </fieldset>
    </div>
  );
}

export interface DevDocFilterBarProps {
  filter: DevDocFilter;
  onChange: (change: UpdateDevDocFilterInput) => void;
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
  const split = showsRepositorySplit(repositories.length);
  return (
    <Popover
      role="dialog"
      label={POPOVER_LABEL}
      className={POPOVER_AT_ROW}
      trigger={(trigger) => (
        <div
          role="group"
          aria-label={POPOVER_LABEL}
          className={cx('flex flex-wrap gap-1.5 px-1 pb-2', ROW_ANCHOR)}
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
      <FilterOptions
        filter={filter}
        onChange={onChange}
        repositories={repositories}
      />
    </Popover>
  );
}
