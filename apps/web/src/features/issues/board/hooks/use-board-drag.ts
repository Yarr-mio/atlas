import { useRef, useState } from 'react';
import type { BoardDragHandlers } from '@/features/issues/board/components/BoardColumnView';
import type { IssueBoard, IssueStatus } from '@/features/issues/board/contract';
import type { PendingMove } from '@/features/issues/board/hooks/use-issue-board';
import {
  boardColumns,
  moveOnBoard,
} from '@/features/issues/board/lib/board-move';

type Move = (pending: PendingMove, onSettled: () => void) => void;

/**
 * 끌기 상태: 끄는 동안 보이는 보드를 멈춰 두어 그 사이 온 변경(SSE)이 끌던 카드를 튕기지 않게 한다.
 * 놓으면 옮긴 모양을 보이다가 서버 답(성공 · 실패)이 오면 쿼리 값으로 돌아간다
 */
export function useBoardDrag(board: IssueBoard | undefined, move: Move) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [frozen, setFrozen] = useState<IssueBoard>();
  const pending = useRef(false);
  const view = frozen ?? board;

  const apply = (issueId: string, status: IssueStatus, index: number) => {
    const next = moveOnBoard(view, { issueId, status, index });
    const card = view?.columns
      .flatMap(({ issues }) => issues)
      .find(({ id }) => id === issueId);
    if (!next || !card) {
      return false;
    }
    pending.current = true;
    setFrozen(next.board);
    move({ card, move: next }, () => {
      pending.current = false;
      setFrozen(undefined);
    });
    return true;
  };

  const handlers: BoardDragHandlers = {
    draggingId,
    start: (issueId) => {
      setFrozen(board);
      setDraggingId(issueId);
    },
    end: () => {
      setDraggingId(null);
      if (!pending.current) {
        setFrozen(undefined);
      }
    },
    drop: (status, index) => {
      if (draggingId !== null) {
        apply(draggingId, status, index);
      }
    },
    moveTo: (issueId, status) => {
      const column = boardColumns(view).find((item) => item.status === status);
      apply(issueId, status, column?.items.length ?? 0);
    },
  };
  return { view, handlers };
}
