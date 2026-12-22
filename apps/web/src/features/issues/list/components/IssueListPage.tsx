import type { IssueSort } from '@/features/issues/board/contract';
import { IssuesEmpty } from '@/features/issues/components/IssuesEmpty';
import { IssuesHeader } from '@/features/issues/components/IssuesHeader';
import type { IssueFilter } from '@/features/issues/filters/lib/issue-filter';
import { IssueTable } from '@/features/issues/list/components/IssueTable';
import { useIssueList } from '@/features/issues/list/hooks/use-issue-list';
import { Button } from '@/ui';

export interface IssueListPageProps {
  ws: string;
  projectKey: string;
  filter: IssueFilter;
  sort: IssueSort;
  onFilterChange: (next: IssueFilter) => void;
  onSortChange: (sort: IssueSort) => void;
  onNewIssue?: () => void;
}

/** E02 이슈 목록: 필터 · 정렬(목록에만) · 커서로 더 불러오기. "내 이슈"는 담당=나가 걸린 이 화면이다 */
export function IssueListPage({
  ws,
  projectKey,
  filter,
  sort,
  onFilterChange,
  onSortChange,
  onNewIssue,
}: IssueListPageProps) {
  const list = useIssueList({ ws, projectKey }, filter, sort);
  const issues = list.data?.pages.flatMap(({ items }) => items) ?? [];
  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <IssuesHeader
        ws={ws}
        projectKey={projectKey}
        title="목록"
        filter={filter}
        onFilterChange={onFilterChange}
        sort={{ value: sort, onChange: onSortChange }}
        onNewIssue={onNewIssue}
      />
      <div className="flex flex-col gap-3 px-8 py-6">
        {list.isSuccess && issues.length === 0 ? (
          <IssuesEmpty filter={filter} />
        ) : (
          <IssueTable issues={issues} now={new Date()} />
        )}
        {list.hasNextPage && (
          <Button
            variant="secondary"
            size="sm"
            className="self-center"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            더 불러오기
          </Button>
        )}
      </div>
    </div>
  );
}
