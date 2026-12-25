import type { QaCase } from '@polaris/schema';

/** 목록 마감일 정렬. 전체는 서버 순서를 유지한다 */
export const QA_DUE_SORT = {
  all: 'all',
  late: 'late',
  early: 'early',
} as const;

export type QaDueSort = (typeof QA_DUE_SORT)[keyof typeof QA_DUE_SORT];

function dueValue(dueOn: string | null): string | null {
  return dueOn === null || dueOn === '' ? null : dueOn;
}

function compareDue(
  left: string | null,
  right: string | null,
  lateFirst: boolean,
): number {
  if (left === null && right === null) {
    return 0;
  }
  if (left === null) {
    return 1;
  }
  if (right === null) {
    return -1;
  }
  return lateFirst ? right.localeCompare(left) : left.localeCompare(right);
}

/** 마감일 늦은 순 · 빠른 순이며 마감이 없는 건은 뒤로 둔다 */
export function sortQaCasesByDue<T extends QaCase>(
  items: readonly T[],
  sort: QaDueSort,
): T[] {
  if (sort === QA_DUE_SORT.all) {
    return [...items];
  }
  const lateFirst = sort === QA_DUE_SORT.late;
  return [...items].sort((left, right) =>
    compareDue(dueValue(left.dueOn), dueValue(right.dueOn), lateFirst),
  );
}
