import { showsRepositorySplit } from '@polaris/schema';
import { Funnel } from 'lucide-react';
import type { ReactNode } from 'react';
import { useDevDocTree } from '@/features/dev-docs';
import { IssueStatus } from '@polaris/schema';
import { useLabels } from '@/features/issues/hooks/use-issues';
import { AssigneeChoices } from '@/features/issues/filters/components/AssigneeChoices';
import {
  DEFAULT_ISSUE_FILTER,
  filterConditionCount,
  type IssueFilter,
} from '@/features/issues/filters/lib/issue-filter';
import { Button, cx, Popover } from '@/ui';
import { Checkbox } from '@/ui/Choice';
import { FILTER_SECTION_CLASS, filterChipClass } from '@/ui/filter-chip';
import { FOCUS_RING } from '@/ui/focus';

const LABEL = '이슈 필터';

/** 고른 값을 넣거나 뺀 새 목록 */
function toggled<T>(list: readonly T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className={FILTER_SECTION_CLASS}>{title}</legend>
      {children}
    </fieldset>
  );
}

/** 칩 여러 개 중 고르기(상태 · 라벨 · 브랜치). 고른 칩은 파란 테두리 */
function ChipChoices({
  options,
  chosen,
  onToggle,
}: {
  options: readonly { value: string; label: string }[];
  chosen: readonly string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 px-2 pb-1">
      {options.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={chosen.includes(value)}
          onClick={() => onToggle(value)}
          className={filterChipClass(chosen.includes(value))}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

interface OptionsProps {
  ws: string;
  projectKey: string;
  filter: IssueFilter;
  set: (patch: Partial<IssueFilter>) => void;
}

/** 라벨(이슈 라벨) · 브랜치 폴더 · 레포(개발 문서 트리의 폴더 · 레포) 칸. 레포가 2개 이상이면 폴더 앞에 별칭 */
function SourceOptions({ ws, projectKey, filter, set }: OptionsProps) {
  const labels = useLabels(ws, projectKey).data?.items ?? [];
  const tree = useDevDocTree(ws, projectKey).data;
  const repositories = tree?.repositories ?? [];
  const split = showsRepositorySplit(repositories.length);
  const branches = (tree?.branches ?? []).map(({ id, name, repository }) => ({
    value: id,
    label: split && repository ? `${repository.alias} · ${name}` : name,
  }));
  return (
    <>
      {labels.length > 0 && (
        <Section title="라벨">
          <ChipChoices
            options={labels.map(({ id, name }) => ({ value: id, label: name }))}
            chosen={filter.labelIds}
            onToggle={(id) => set({ labelIds: toggled(filter.labelIds, id) })}
          />
        </Section>
      )}
      {branches.length > 0 && (
        <Section title="브랜치">
          <ChipChoices
            options={branches}
            chosen={filter.branchIds}
            onToggle={(name) =>
              set({ branchIds: toggled(filter.branchIds, name) })
            }
          />
        </Section>
      )}
      {split && (
        <Section title="레포">
          {repositories.map(({ id, alias, fullName }) => (
            <Checkbox
              key={id}
              checked={filter.repositoryIds.includes(id)}
              onChange={() =>
                set({ repositoryIds: toggled(filter.repositoryIds, id) })
              }
            >
              {`${alias} · ${fullName}`}
            </Checkbox>
          ))}
        </Section>
      )}
    </>
  );
}

function FilterOptions(props: OptionsProps) {
  const { filter, set } = props;
  return (
    <div className="flex w-68 flex-col">
      <Section title="담당">
        <AssigneeChoices
          ws={props.ws}
          value={filter.assignees}
          onChange={(assignees) => set({ assignees })}
        />
      </Section>
      <Section title="상태">
        <ChipChoices
          options={IssueStatus.options.map((status) => ({
            value: status,
            label: status,
          }))}
          chosen={filter.statuses}
          onToggle={(status) =>
            set({
              statuses: toggled(
                filter.statuses,
                status as IssueFilter['statuses'][number],
              ),
            })
          }
        />
      </Section>
      <Section title="표시">
        <Checkbox
          checked={filter.blockedOnly}
          onChange={() => set({ blockedOnly: !filter.blockedOnly })}
        >
          blocked만
        </Checkbox>
        <Checkbox
          checked={filter.staleOnly}
          onChange={() => set({ staleOnly: !filter.staleOnly })}
        >
          멈춤만
        </Checkbox>
      </Section>
      <SourceOptions {...props} />
      <div className="mt-1 flex items-center justify-between border-t border-border-subtle px-2 pt-2 pb-1">
        <span className="text-caption text-text-tertiary">
          조건 {filterConditionCount(filter)}개
        </span>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => set(DEFAULT_ISSUE_FILTER)}
        >
          필터 초기화
        </Button>
      </div>
    </div>
  );
}

export interface IssueFilterButtonProps {
  ws: string;
  projectKey: string;
  filter: IssueFilter;
  onChange: (next: IssueFilter) => void;
}

/** G06 `필터` 버튼 → 팝오버 하나: 담당 체크, 상태 · 라벨 · 브랜치 칩, 표시(blocked만 · 멈춤만) · 레포 체크, 조건 수 · 초기화 */
export function IssueFilterButton({
  onChange,
  ...rest
}: IssueFilterButtonProps) {
  const count = filterConditionCount(rest.filter);
  const set = (patch: Partial<IssueFilter>) =>
    onChange({ ...rest.filter, ...patch });
  return (
    <Popover
      role="dialog"
      label={LABEL}
      className="[position-area:block-end_span-inline-start]"
      trigger={(trigger) => (
        <button
          type="button"
          {...trigger}
          className={cx(
            FOCUS_RING,
            'inline-flex h-7 items-center gap-1 rounded-control border px-2.5 text-body-sm font-medium [&_svg]:size-4',
            count > 0
              ? 'border-border-accent bg-accent-subtle text-text-accent'
              : 'border-border bg-surface text-text hover:bg-surface-hover',
          )}
        >
          <Funnel aria-hidden />
          필터{count > 0 && ` ${count}`}
        </button>
      )}
    >
      <FilterOptions {...rest} set={set} />
    </Popover>
  );
}
