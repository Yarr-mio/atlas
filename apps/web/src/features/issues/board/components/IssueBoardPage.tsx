import type { IssueStatus } from '@polaris/schema';
import { BoardColumnView } from '@/features/issues/board/components/BoardColumnView';
import { useBoardDrag } from '@/features/issues/board/hooks/use-board-drag';
import {
  useIssueBoard,
  useMoveIssue,
} from '@/features/issues/board/hooks/use-issue-board';
import { boardColumns } from '@/features/issues/board/lib/board-move';
import { IssuesEmpty } from '@/features/issues/components/IssuesEmpty';
import { IssuesHeader } from '@/features/issues/components/IssuesHeader';
import type { IssueFilter } from '@/features/issues/filters/lib/issue-filter';
import { Toast } from '@/ui';

const MOVE_FAILED = '이슈를 옮기지 못했습니다. 원래 자리로 돌렸습니다.';

export interface IssueBoardPageProps {
  ws: string;
  projectKey: string;
  filter: IssueFilter;
  onFilterChange: (next: IssueFilter) => void;
  /** 새 이슈 창을 연다(열 머리 ＋면 그 상태로). 없으면 버튼을 그리지 않는다 */
  onNewIssue?: (status?: IssueStatus) => void;
}

/** E01 이슈 보드: 상태 열 다섯 개(rank 순), 끌어서 · 카드 메뉴로 옮긴다. 정렬 메뉴는 없다 */
export function IssueBoardPage({
  ws,
  projectKey,
  filter,
  onFilterChange,
  onNewIssue,
}: IssueBoardPageProps) {
  const target = { ws, projectKey };
  const { data, isLoading } = useIssueBoard(target, filter);
  const mover = useMoveIssue(target, filter);
  const { view, handlers } = useBoardDrag(data, mover.move);
  const columns = boardColumns(view);
  const empty = !isLoading && columns.every(({ items }) => items.length === 0);
  const now = new Date();
  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <IssuesHeader
        {...target}
        title="보드"
        filter={filter}
        onFilterChange={onFilterChange}
        onNewIssue={onNewIssue && (() => onNewIssue())}
      />
      {empty ? (
        <IssuesEmpty filter={filter} />
      ) : (
        <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto px-8 py-6">
          {columns.map((column) => (
            <BoardColumnView
              key={column.status}
              params={target}
              column={column}
              now={now}
              drag={handlers}
              onNewIssue={onNewIssue}
            />
          ))}
        </div>
      )}
      {mover.failed && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2">
          <Toast tone="danger" onDismiss={mover.dismiss}>
            {MOVE_FAILED}
          </Toast>
        </div>
      )}
    </div>
  );
}
