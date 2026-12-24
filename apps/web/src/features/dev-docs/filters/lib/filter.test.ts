import { DEFAULT_DEV_DOC_FILTER } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  commonDocVisible,
  filterDevDocTree,
} from '@/features/dev-docs/filters/lib/filter';
import { fakeBranch, fakeDoc } from '@/shared/testing/fake-dev-docs';

const ME = { userId: crypto.randomUUID(), name: '민석' };
const OTHER = { userId: crypto.randomUUID(), name: '지수' };

function tree() {
  return {
    common: [],
    repositories: [],
    branches: [
      fakeBranch('feat/mine', {
        assignees: [ME],
        docs: [
          fakeDoc('plan', 'a', { status: 'todo' }),
          fakeDoc('plan', 'b', { status: 'done' }),
        ],
      }),
      fakeBranch('feat/other', {
        assignees: [OTHER],
        docs: [fakeDoc('design', 'c', { status: 'todo' })],
      }),
    ],
  };
}

const names = (t: ReturnType<typeof filterDevDocTree>) =>
  t.branches.map(({ name }) => name);

describe('트리 필터', () => {
  it('기본값은 모두 보인다', () => {
    const result = filterDevDocTree(tree(), {
      filter: DEFAULT_DEV_DOC_FILTER,
      meId: ME.userId,
    });
    expect(names(result)).toEqual(['feat/mine', 'feat/other']);
  });

  it('내 담당은 내가 담당인 폴더만', () => {
    const filter = { ...DEFAULT_DEV_DOC_FILTER, mine: true };
    expect(
      names(filterDevDocTree(tree(), { filter, meId: ME.userId })),
    ).toEqual(['feat/mine']);
    expect(names(filterDevDocTree(tree(), { filter, meId: null }))).toEqual([]);
  });

  it('상태는 맞는 문서만 남기고 빈 폴더는 숨긴다', () => {
    const filter = { ...DEFAULT_DEV_DOC_FILTER, statuses: ['done' as const] };
    const result = filterDevDocTree(tree(), { filter, meId: ME.userId });
    expect(names(result)).toEqual(['feat/mine']);
    expect(result.branches[0]?.docs.map(({ fileName }) => fileName)).toEqual([
      'b',
    ]);
  });

  it('상태를 여러 개 고르면 그중 하나에 맞는 문서를 남긴다', () => {
    const filter = {
      ...DEFAULT_DEV_DOC_FILTER,
      statuses: ['todo' as const, 'done' as const],
    };
    const result = filterDevDocTree(tree(), { filter, meId: ME.userId });
    expect(names(result)).toEqual(['feat/mine', 'feat/other']);
    expect(result.branches[0]?.docs.map(({ fileName }) => fileName)).toEqual([
      'a',
      'b',
    ]);
  });

  it('공통 문서: 내 담당은 문서 담당, 고정 문서는 상태 필터를 받지 않는다', () => {
    const mine = { ...DEFAULT_DEV_DOC_FILTER, mine: true };
    const doc = {
      assigneeIds: [ME.userId],
      statusApplies: false,
      status: null,
    };
    expect(commonDocVisible(doc, { filter: mine, meId: ME.userId })).toBe(true);
    expect(commonDocVisible(doc, { filter: mine, meId: OTHER.userId })).toBe(
      false,
    );
    const done = { ...DEFAULT_DEV_DOC_FILTER, statuses: ['done' as const] };
    expect(commonDocVisible(doc, { filter: done, meId: null })).toBe(true);
    expect(
      commonDocVisible(
        { assigneeIds: [], statusApplies: true, status: 'todo' },
        { filter: done, meId: null },
      ),
    ).toBe(false);
  });

  it('주소로 고른 폴더는 내 담당과 상태 필터에 걸려도 남긴다', () => {
    const all = tree();
    const result = filterDevDocTree(all, {
      filter: { ...DEFAULT_DEV_DOC_FILTER, mine: true, statuses: ['done'] },
      meId: ME.userId,
      focusedBranchId: all.branches[1]?.id,
    });
    expect(names(result)).toEqual(['feat/mine', 'feat/other']);
  });
});
