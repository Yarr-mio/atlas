import type { QaCase } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { QA_DUE_SORT, sortQaCasesByDue } from '@/features/qa/lib/due-sort';

function qaCase(name: string, dueOn: string | null): QaCase {
  return {
    id: crypto.randomUUID(),
    seq: 1,
    key: 'QA-1',
    name,
    scale: 'full',
    status: 'preparing',
    dueOn,
    build: null,
    refs: [],
    targets: [],
    assignees: [],
    createdBy: { userId: '0193f6b0-0000-7000-8000-000000000001', name: '담당' },
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  };
}

const EARLY = qaCase('빠른 건', '2026-12-10');
const LATE = qaCase('늦은 건', '2026-12-31');
const NONE = qaCase('마감 없음', null);
const ITEMS = [EARLY, NONE, LATE];

describe('sortQaCasesByDue', () => {
  it('전체는 받은 순서를 유지한다', () => {
    expect(
      sortQaCasesByDue(ITEMS, QA_DUE_SORT.all).map((item) => item.name),
    ).toEqual(['빠른 건', '마감 없음', '늦은 건']);
  });

  it('늦은 순과 빠른 순이며 마감 없는 건은 뒤다', () => {
    expect(
      sortQaCasesByDue(ITEMS, QA_DUE_SORT.late).map((item) => item.name),
    ).toEqual(['늦은 건', '빠른 건', '마감 없음']);
    expect(
      sortQaCasesByDue(ITEMS, QA_DUE_SORT.early).map((item) => item.name),
    ).toEqual(['빠른 건', '늦은 건', '마감 없음']);
  });
});
