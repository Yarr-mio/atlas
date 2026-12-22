import { Plus } from 'lucide-react';
import type { IssueSort } from '@/features/issues/board/contract';
import { IssueFilterButton } from '@/features/issues/filters/components/IssueFilterButton';
import type { IssueFilter } from '@/features/issues/filters/lib/issue-filter';
import { Button, Select } from '@/ui';

const ASSIGNEE = { all: 'all', me: 'me' } as const;
type Assignee = (typeof ASSIGNEE)[keyof typeof ASSIGNEE];

const ASSIGNEE_OPTIONS = [
  { value: ASSIGNEE.all, label: '담당: 전체' },
  { value: ASSIGNEE.me, label: '담당: 나' },
] as const;

const SORT_OPTIONS: readonly { value: IssueSort; label: string }[] = [
  { value: 'updated', label: '정렬: 최근 수정' },
  { value: 'created', label: '정렬: 만든 순' },
  { value: 'priority', label: '정렬: 우선순위' },
  { value: 'number', label: '정렬: 번호' },
];

export interface IssuesHeaderProps {
  ws: string;
  projectKey: string;
  /** 보기 이름(보드 · 목록). 본문 탭은 없다(결정 1) */
  title: string;
  filter: IssueFilter;
  onFilterChange: (next: IssueFilter) => void;
  /** 정렬은 목록에만(결정 4) */
  sort?: { value: IssueSort; onChange: (sort: IssueSort) => void };
  onNewIssue?: () => void;
}

/** 이슈 본문 머리(E01 · E02): 보기 이름 + 담당 · (목록이면 정렬) · 필터 + 새 이슈 */
export function IssuesHeader({
  title,
  filter,
  onFilterChange,
  sort,
  onNewIssue,
  ...target
}: IssuesHeaderProps) {
  return (
    <header className="flex flex-wrap items-center gap-2 border-b border-border-subtle bg-surface px-8 py-5">
      <h1 className="flex-1 text-h1 font-semibold text-text">{title}</h1>
      <Select<Assignee>
        label="담당"
        hideLabel
        size="sm"
        className="w-fit"
        value={filter.mine ? ASSIGNEE.me : ASSIGNEE.all}
        options={ASSIGNEE_OPTIONS}
        onChange={(value) =>
          onFilterChange({ ...filter, mine: value === ASSIGNEE.me })
        }
      />
      {sort && (
        <Select<IssueSort>
          label="정렬"
          hideLabel
          size="sm"
          className="w-fit"
          value={sort.value}
          options={SORT_OPTIONS}
          onChange={sort.onChange}
        />
      )}
      <IssueFilterButton
        {...target}
        filter={filter}
        onChange={onFilterChange}
      />
      {onNewIssue && (
        <Button
          size="sm"
          leadingIcon={<Plus aria-hidden />}
          onClick={onNewIssue}
        >
          새 이슈
        </Button>
      )}
    </header>
  );
}
