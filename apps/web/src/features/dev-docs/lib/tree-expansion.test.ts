import { DEFAULT_DEV_DOC_FILTER } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  openDocPlace,
  treeExpansion,
  withCategoryToggled,
} from '@/features/dev-docs/lib/tree-expansion';
import { fakeBranch, fakeDoc } from '@/shared/testing/fake-dev-docs';

const DOC = fakeDoc('plan', '2026-12-22-계획');
const BRANCH = fakeBranch('feat/a', { docs: [DOC, fakeDoc('adr', 'adr')] });
const TREE = { common: [], repositories: [], branches: [BRANCH] };

describe('트리 접기(D9)', () => {
  it('카테고리를 접고 펴면 설정에 남고 지운다', () => {
    const folded = withCategoryToggled(
      DEFAULT_DEV_DOC_FILTER,
      BRANCH.id,
      'adr',
    );
    expect(folded.collapsedCategories).toEqual([
      { branchId: BRANCH.id, category: 'adr' },
    ]);
    expect(
      treeExpansion(folded, null).isCategoryExpanded(BRANCH.id, 'adr'),
    ).toBe(false);
    expect(
      withCategoryToggled(folded, BRANCH.id, 'adr').collapsedCategories,
    ).toEqual([]);
  });

  it('열린 문서의 폴더 · 카테고리는 접혀 있어도 펼친다', () => {
    const filter = {
      ...DEFAULT_DEV_DOC_FILTER,
      collapsedBranchIds: [BRANCH.id],
      collapsedCategories: [
        { branchId: BRANCH.id, category: 'plan' as const },
        { branchId: BRANCH.id, category: 'adr' as const },
      ],
    };
    const open = openDocPlace(TREE, DOC.id);
    expect(open).toEqual({ branchId: BRANCH.id, category: 'plan' });
    const expansion = treeExpansion(filter, open);
    expect(expansion.isFolderExpanded(BRANCH.id)).toBe(true);
    expect(expansion.isCategoryExpanded(BRANCH.id, 'plan')).toBe(true);
    expect(expansion.isCategoryExpanded(BRANCH.id, 'adr')).toBe(false);
    expect(openDocPlace(TREE, undefined)).toBeNull();
  });
});
