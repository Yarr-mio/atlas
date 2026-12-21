import { type CommentThread, CommentTargetType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  blockMarks,
  focusOf,
  newThreadTarget,
  nextOpenThread,
  rowMarks,
  threadsAt,
} from '@/features/comments/lib/panel-threads';

function thread(
  id: string,
  position: string,
  status: 'open' | 'resolved' = 'open',
): CommentThread {
  return {
    id,
    documentId: 'doc',
    target: { type: 'block', position },
    targetLabel: null,
    status,
    resolvedAt: null,
    messages: [],
    createdAt: '2026-12-21T00:00:00Z',
  };
}

const A = thread('a', 'P1');
const B = thread('b', 'P2', 'resolved');
const C = thread('c', 'P3');
const ROW: CommentThread = {
  ...thread('r', 'x'),
  target: { type: 'row', itemKey: 'row-1' },
};

describe('창에 보일 대화', () => {
  it('블록: 묶인 id 또는 같은 위치의 블록 대화', () => {
    expect(
      threadsAt([A, B, C, ROW], {
        type: CommentTargetType.Block,
        spot: { position: 'P2', threadIds: ['a'] },
      }).map(({ id }) => id),
    ).toEqual(['a', 'b']);
  });

  it('행: 그 행의 대화. 새 대화는 그 행에 단다', () => {
    const focus = focusOf(ROW);
    expect(threadsAt([A, ROW], focus).map(({ id }) => id)).toEqual(['r']);
    expect(newThreadTarget(focus)).toEqual({ type: 'row', itemKey: 'row-1' });
    expect(newThreadTarget(focusOf(A))).toEqual({
      type: 'block',
      position: 'P1',
    });
  });

  it('여백 · 행 표시는 미해결 여부와 함께', () => {
    expect(blockMarks([A, B, ROW])).toEqual([
      { threadId: 'a', position: 'P1', open: true },
      { threadId: 'b', position: 'P2', open: false },
    ]);
    expect(rowMarks([A, ROW])).toEqual([
      { threadId: 'r', itemKey: 'row-1', open: true },
    ]);
  });

  it('다음은 창에 없는 다음 미해결 대화, 끝이면 처음으로', () => {
    expect(nextOpenThread([A, B, C], [A])?.id).toBe('c');
    expect(nextOpenThread([A, B, C], [C])?.id).toBe('a');
    expect(nextOpenThread([A, B], [A])).toBeNull();
    expect(nextOpenThread([A, ROW], [A])?.id).toBe('r');
  });
});
