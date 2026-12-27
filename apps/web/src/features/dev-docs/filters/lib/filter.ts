import type {
  DevDocFilter,
  DevDocStatus,
  DevDocTree,
  DevDocTreeBranch,
  UpdateDevDocFilterInput,
} from '@polaris/schema';

/** 목록에 있던 값(chosen)이면 빼고 없던 값이면 더하는 변경(여러 개 고르는 필터 · 접은 폴더) */
export function toggleChange(
  chosen: boolean,
  items: NonNullable<UpdateDevDocFilterInput['add']>,
): UpdateDevDocFilterInput {
  return chosen ? { remove: items } : { add: items };
}

/** 필터와 지금 사용자. me가 아직 없으면 내 담당은 비어 보인다 */
export interface TreeFilterContext {
  filter: DevDocFilter;
  meId: string | null;
  /** 주소로 고른 브랜치 폴더, 필터와 상관없이 표시 */
  focusedBranchId?: string | undefined;
}

/** 공통 문서 행(W11-04)도 같은 규칙으로 거를 수 있게 담당 · 상태만 본다 */
export interface FilterableCommonDoc {
  assigneeIds: readonly string[];
  /** 고정 문서는 false라 상태 필터를 받지 않는다(D-8) */
  statusApplies: boolean;
  status: DevDocStatus | null;
}

function isMine(assigneeIds: readonly string[], meId: string | null): boolean {
  return meId !== null && assigneeIds.includes(meId);
}

/** 고른 상태가 없으면 모든 상태, 있으면 그중 하나 */
function statusPasses(
  statuses: readonly DevDocStatus[],
  status: DevDocStatus | null,
): boolean {
  return (
    statuses.length === 0 || (status !== null && statuses.includes(status))
  );
}

/** 공통 문서 행이 보이는지: 내 담당이면 문서 담당, 상태는 상태가 있는 문서만. 레포 필터와는 상관없다 */
export function commonDocVisible(
  doc: FilterableCommonDoc,
  { filter, meId }: TreeFilterContext,
): boolean {
  if (filter.mine && !isMine(doc.assigneeIds, meId)) {
    return false;
  }
  return !doc.statusApplies || statusPasses(filter.statuses, doc.status);
}

function filterBranch(
  branch: DevDocTreeBranch,
  { filter, meId, focusedBranchId }: TreeFilterContext,
): DevDocTreeBranch | null {
  if (branch.id === focusedBranchId) {
    return branch;
  }
  const assigneeIds = branch.assignees.map(({ userId }) => userId);
  if (filter.mine && !isMine(assigneeIds, meId)) {
    return null;
  }
  if (filter.statuses.length === 0) {
    return branch;
  }
  const docs = branch.docs.filter(({ status }) =>
    statusPasses(filter.statuses, status),
  );
  return docs.length === 0 ? null : { ...branch, docs };
}

/**
 * 트리 필터(D-8) 중 내 담당(폴더 담당) · 상태(여러 개)를 건다. 상태를 고르면 맞는 문서가 없는 폴더는 숨긴다.
 * 레포 · 보관 폴더는 트리 모양(devDocTreeView)이 정한다
 */
export function filterDevDocTree(
  tree: DevDocTree,
  context: TreeFilterContext,
): DevDocTree {
  return {
    ...tree,
    branches: tree.branches.flatMap((branch) => {
      const kept = filterBranch(branch, context);
      return kept ? [kept] : [];
    }),
  };
}
