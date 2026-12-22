import { AssigneeFilter } from '@/features/issues/filters/components/AssigneeFilter';
import {
  TEAM_SORT,
  type TeamSort,
  type TeamView,
} from '@/features/issues/team/lib/team-search';
import { Select, type SelectOption } from '@/ui';

const TITLE = '팀 현황';
const SORT_OPTIONS: readonly SelectOption<TeamSort>[] = [
  { value: TEAM_SORT.recent, label: '정렬: 최근 기록' },
  { value: TEAM_SORT.name, label: '정렬: 이름순' },
];

export interface TeamStatusHeaderProps {
  ws: string;
  view: TeamView;
  onViewChange: (next: TeamView) => void;
}

/** E03 머리: 화면 이름 + 담당 · 정렬(필터는 두지 않는다, W13 결정 3) */
export function TeamStatusHeader({
  ws,
  view,
  onViewChange,
}: TeamStatusHeaderProps) {
  return (
    <header className="flex flex-wrap items-center gap-2 border-b border-border-subtle bg-surface px-8 py-5">
      <h1 className="flex-1 text-title font-semibold text-text">{TITLE}</h1>
      <AssigneeFilter
        ws={ws}
        value={view.assignees}
        onChange={(assignees) => onViewChange({ ...view, assignees })}
      />
      <Select<TeamSort>
        label="정렬"
        hideLabel
        size="sm"
        className="w-fit"
        value={view.sort}
        options={SORT_OPTIONS}
        onChange={(sort) => onViewChange({ ...view, sort })}
      />
    </header>
  );
}
