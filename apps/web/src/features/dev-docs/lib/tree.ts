import {
  DEV_DOC_CATEGORIES,
  type DevDocCategory,
  DevBranchStatus,
  type DevDocTree,
  type DevDocTreeBranch,
  type DevDocTreeDoc,
  type ProjectRepository,
  showsRepositorySplit,
} from '@polaris/schema';

export interface TreeCategory {
  category: DevDocCategory;
  docs: DevDocTreeDoc[];
}

export interface TreeBranch {
  branch: DevDocTreeBranch;
  categories: TreeCategory[];
}

/** 레포 머리 하나와 그 아래 폴더. repository가 null이면 "레포 없음" 묶음 */
export interface TreeRepositoryGroup {
  repository: ProjectRepository | null;
  branches: TreeBranch[];
}

export interface DevDocTreeView {
  /** 레포가 2개 이상이라 레포 머리를 보이는지(D-13 · Q8) */
  split: boolean;
  /** split이 아니면 머리 없는 묶음 하나 */
  groups: TreeRepositoryGroup[];
}

function categoriesOf(docs: readonly DevDocTreeDoc[]): TreeCategory[] {
  return DEV_DOC_CATEGORIES.map((category) => ({
    category,
    docs: docs
      .filter((doc) => doc.category === category)
      .sort((a, b) => a.fileName.localeCompare(b.fileName)),
  })).filter(({ docs: inCategory }) => inCategory.length > 0);
}

function treeBranch(branch: DevDocTreeBranch): TreeBranch {
  return { branch, categories: categoriesOf(branch.docs) };
}

function groupOf(
  repository: ProjectRepository,
  branches: readonly TreeBranch[],
): TreeRepositoryGroup {
  return {
    repository,
    branches: branches.filter(
      ({ branch }) => branch.repository?.id === repository.id,
    ),
  };
}

/** 필터(D-8) 중 트리 모양이 정하는 것 */
export interface TreeViewOptions {
  /** 보관된 폴더 보기(기본 꺼짐) */
  showArchived?: boolean;
  /** 이 레포 묶음들만(비어 있으면 전체). 레포 구분이 보일 때(2개 이상)만 쓰고, 없는 레포는 무시한다 */
  repositoryIds?: readonly string[];
  /** 주소로 고른 브랜치 폴더, 보관과 레포 필터에 걸려도 표시 */
  focusedBranchId?: string | undefined;
}

/** 레포 필터로 고른 레포, 주소로 고른 폴더의 레포도 포함, 전체를 보일 때는 빈 목록 */
function chosenRepositories(
  tree: DevDocTree,
  repositoryIds: readonly string[],
  focusedBranchId: string | undefined,
): ProjectRepository[] {
  const chosen = tree.repositories.filter(({ id }) =>
    repositoryIds.includes(id),
  );
  const focused = tree.branches.find(({ id }) => id === focusedBranchId);
  if (chosen.length === 0 || !focused) {
    return chosen;
  }
  const home = focused.repository?.id;
  return tree.repositories.some(({ id }) => id === home)
    ? tree.repositories.filter(
        (item) => item.id === home || chosen.includes(item),
      )
    : [];
}

/**
 * 트리 화면 모양(D-8): 레포 머리(2개 이상일 때만) → 브랜치 폴더 → 카테고리(문서 있는 것만) → 문서.
 * 보관 폴더는 기본 숨김. 해제된 레포의 폴더는 맨 뒤 "레포 없음" 묶음
 */
export function devDocTreeView(
  tree: DevDocTree,
  {
    showArchived = false,
    repositoryIds = [],
    focusedBranchId,
  }: TreeViewOptions = {},
): DevDocTreeView {
  const branches = tree.branches
    .filter(
      ({ id, status }) =>
        showArchived ||
        status === DevBranchStatus.enum.active ||
        id === focusedBranchId,
    )
    .map(treeBranch);
  const split = showsRepositorySplit(tree.repositories.length);
  if (!split) {
    return { split, groups: [{ repository: null, branches }] };
  }
  const chosen = chosenRepositories(tree, repositoryIds, focusedBranchId);
  if (chosen.length > 0) {
    return {
      split,
      groups: chosen.map((repository) => groupOf(repository, branches)),
    };
  }
  const groups: TreeRepositoryGroup[] = tree.repositories.map((repository) =>
    groupOf(repository, branches),
  );
  const known = new Set(tree.repositories.map(({ id }) => id));
  const orphans = branches.filter(
    ({ branch }) => !branch.repository || !known.has(branch.repository.id),
  );
  return {
    split,
    groups:
      orphans.length > 0
        ? [...groups, { repository: null, branches: orphans }]
        : groups,
  };
}
