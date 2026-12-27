import type {
  CollapsedDevDocCategory,
  DevDocCategory,
  DevDocFilter,
  DevDocTree,
  UpdateDevDocFilterInput,
} from '@polaris/schema';
import { toggleChange } from '@/features/dev-docs/filters/lib/filter';

/** 지금 열린 문서가 든 폴더 · 카테고리. 접혀 있어도 펼쳐 보인다 */
export type OpenDocPlace = CollapsedDevDocCategory;

/** 트리 접기(D9): 폴더 · 카테고리를 접은 것은 사용자 설정(트리 필터와 같은 행)에 기억한다 */
export interface TreeExpansion {
  isFolderExpanded: (branchId: string) => boolean;
  isCategoryExpanded: (branchId: string, category: DevDocCategory) => boolean;
}

function samePlace(
  a: CollapsedDevDocCategory,
  branchId: string,
  category: DevDocCategory,
): boolean {
  return a.branchId === branchId && a.category === category;
}

export function openDocPlace(
  tree: DevDocTree,
  devDocId: string | undefined,
): OpenDocPlace | null {
  for (const branch of tree.branches) {
    const doc = branch.docs.find(({ id }) => id === devDocId);
    if (doc) {
      return { branchId: branch.id, category: doc.category };
    }
  }
  return null;
}

export function treeExpansion(
  filter: DevDocFilter,
  open: OpenDocPlace | null,
  focusedBranchId?: string,
): TreeExpansion {
  return {
    isFolderExpanded: (branchId) =>
      open?.branchId === branchId ||
      focusedBranchId === branchId ||
      !filter.collapsedBranchIds.includes(branchId),
    isCategoryExpanded: (branchId, category) =>
      (open !== null && samePlace(open, branchId, category)) ||
      !filter.collapsedCategories.some((item) =>
        samePlace(item, branchId, category),
      ),
  };
}

/** 폴더 하나를 접거나 펴는 변경 */
export function folderToggle(
  filter: DevDocFilter,
  branchId: string,
): UpdateDevDocFilterInput {
  return toggleChange(filter.collapsedBranchIds.includes(branchId), {
    collapsedBranchIds: [branchId],
  });
}

/** 카테고리 하나를 접거나 펴는 변경 */
export function categoryToggle(
  filter: DevDocFilter,
  branchId: string,
  category: DevDocCategory,
): UpdateDevDocFilterInput {
  const collapsed = filter.collapsedCategories.some((item) =>
    samePlace(item, branchId, category),
  );
  return toggleChange(collapsed, {
    collapsedCategories: [{ branchId, category }],
  });
}
