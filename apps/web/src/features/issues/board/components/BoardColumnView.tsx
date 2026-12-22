import { Plus } from 'lucide-react';
import type { DragEvent } from 'react';
import type { IssueStatus } from '@polaris/schema';
import {
  CARD_ID_ATTRIBUTE,
  IssueCard,
} from '@/features/issues/board/components/IssueCard';
import type { BoardColumn } from '@/features/issues/board/lib/board-move';
import type { IssuesParams } from '@/features/issues/lib/links';
import {
  BOARD_DRAG_TYPE,
  dropIndex,
  isBoardDrag,
} from '@/features/issues/board/lib/drop-index';
import { ISSUE_STATUS_TONE } from '@/features/issues/lib/status';
import { Badge, IconButton } from '@/ui';

export interface BoardDragHandlers {
  draggingId: string | null;
  start: (issueId: string) => void;
  end: () => void;
  drop: (status: IssueStatus, index: number) => void;
  moveTo: (issueId: string, status: IssueStatus) => void;
}

export interface BoardColumnViewProps {
  params: IssuesParams;
  column: BoardColumn;
  now: Date;
  drag: BoardDragHandlers;
  onNewIssue?: (status: IssueStatus) => void;
}

/** 열 머리: 상태 점 · 이름 · 개수 · ＋(그 상태로 새 이슈) */
function ColumnHead({
  status,
  count,
  onNewIssue,
}: {
  status: IssueStatus;
  count: number;
  onNewIssue?: (status: IssueStatus) => void;
}) {
  return (
    <h2 className="flex items-center gap-2 px-1 text-body font-medium text-text">
      <Badge
        tone={ISSUE_STATUS_TONE[status]}
        dot
        className="bg-transparent px-0"
      >
        <span className="text-text">{status}</span>
      </Badge>
      <span className="flex-1 text-caption text-text-tertiary">{count}</span>
      {onNewIssue && (
        <IconButton
          label={`${status}에 새 이슈`}
          icon={<Plus aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={() => onNewIssue(status)}
        />
      )}
    </h2>
  );
}

/** 이 보드의 끌기로 표시하고(카드 id) 끌기 상태를 시작한다 */
function startDrag(
  event: DragEvent<HTMLElement>,
  issueId: string,
  drag: BoardDragHandlers,
) {
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData(BOARD_DRAG_TYPE, issueId);
  drag.start(issueId);
}

/** 보드 열(E01): 머리(상태 점 · 이름 · 개수 · ＋) + 카드. 카드를 끌어 놓을 수 있다 */
export function BoardColumnView({
  params,
  column,
  now,
  drag,
  onNewIssue,
}: BoardColumnViewProps) {
  const { status, items } = column;
  const over = (event: DragEvent<HTMLElement>) => {
    if (drag.draggingId !== null && isBoardDrag(event.dataTransfer)) {
      event.preventDefault();
    }
  };
  const drop = (event: DragEvent<HTMLUListElement>) => {
    if (!isBoardDrag(event.dataTransfer)) {
      return;
    }
    event.preventDefault();
    drag.drop(
      status,
      dropIndex(
        event.currentTarget,
        event.clientY,
        CARD_ID_ATTRIBUTE,
        drag.draggingId,
      ),
    );
  };
  return (
    <section
      aria-label={status}
      className="flex min-w-44 flex-1 flex-col gap-2 rounded-card bg-surface-muted p-2"
    >
      <ColumnHead
        status={status}
        count={items.length}
        onNewIssue={onNewIssue}
      />
      <ul
        aria-label={`${status} 카드`}
        onDragOver={over}
        onDrop={drop}
        className="flex min-h-24 flex-1 flex-col gap-2"
      >
        {items.map((issue) => (
          <IssueCard
            key={issue.id}
            params={params}
            issue={issue}
            now={now}
            dragging={drag.draggingId === issue.id}
            onDragStart={(event) => startDrag(event, issue.id, drag)}
            onDragEnd={drag.end}
            onMoveTo={(next) => drag.moveTo(issue.id, next)}
          />
        ))}
      </ul>
    </section>
  );
}
