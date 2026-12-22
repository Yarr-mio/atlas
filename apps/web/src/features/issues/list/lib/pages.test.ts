import { describe, expect, it } from 'vitest';
import { pagedIssues } from '@/features/issues/list/lib/pages';
import { fakeIssue } from '@/features/issues/testing/fake-issues';

describe('목록 쪽 합치기(E02)', () => {
  it('다음 쪽에 같은 이슈가 또 오면 처음 것 하나만 둔다', () => {
    const [a, b, c] = [
      fakeIssue(1, 'todo'),
      fakeIssue(2, 'todo'),
      fakeIssue(3, 'todo'),
    ];
    expect(
      pagedIssues([
        { items: [a, b], nextCursor: '2' },
        { items: [b, c], nextCursor: null },
      ]).map(({ key }) => key),
    ).toEqual(['ATLAS-1', 'ATLAS-2', 'ATLAS-3']);
    expect(pagedIssues(undefined)).toEqual([]);
  });
});
