import { describe, expect, it } from 'vitest';
import type { IssueBoard } from '@/features/issues/board/contract';
import {
  boardColumns,
  moveOnBoard,
} from '@/features/issues/board/lib/board-move';
import { fakeIssue } from '@/features/issues/testing/fake-issues';

const A = fakeIssue(1, 'todo');
const B = fakeIssue(2, 'todo');
const C = fakeIssue(3, 'todo');
const D = fakeIssue(4, 'in_progress');
const BOARD: IssueBoard = {
  columns: [
    { status: 'todo', issues: [A, B, C] },
    { status: 'in_progress', issues: [D] },
  ],
};

const keys = (board: IssueBoard | undefined, status: string) =>
  boardColumns(board)
    .find((column) => column.status === status)
    ?.items.map(({ key }) => key);

describe('보드 카드 옮기기(E01)', () => {
  it('열 다섯 개를 늘 같은 순서로, 없는 열은 비운다', () => {
    expect(boardColumns(BOARD).map(({ status }) => status)).toEqual([
      'backlog',
      'todo',
      'in_progress',
      'in_review',
      'done',
    ]);
    expect(keys(BOARD, 'done')).toEqual([]);
  });

  it('다른 열로 옮기면 상태 · 앞뒤 이슈를 보낸다', () => {
    const move = moveOnBoard(BOARD, {
      issueId: B.id,
      status: 'in_progress',
      index: 1,
    });
    expect(move?.input).toEqual({
      status: 'in_progress',
      afterNumber: D.number,
      beforeNumber: null,
    });
    expect(keys(move?.board, 'todo')).toEqual(['ATLAS-1', 'ATLAS-3']);
    expect(keys(move?.board, 'in_progress')).toEqual(['ATLAS-4', 'ATLAS-2']);
  });

  it('같은 열 안 순서를 바꾼다', () => {
    const move = moveOnBoard(BOARD, {
      issueId: C.id,
      status: 'todo',
      index: 0,
    });
    expect(move?.input).toEqual({
      status: 'todo',
      afterNumber: null,
      beforeNumber: A.number,
    });
    expect(keys(move?.board, 'todo')).toEqual([
      'ATLAS-3',
      'ATLAS-1',
      'ATLAS-2',
    ]);
  });

  it('같은 자리에 놓으면 아무것도 보내지 않는다', () => {
    expect(
      moveOnBoard(BOARD, { issueId: B.id, status: 'todo', index: 1 }),
    ).toBe(null);
  });
});
