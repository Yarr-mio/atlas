import {
  type CreateDevDocInput,
  DevBranchName,
  DevBranchStatus,
  type DevDocCategory,
  DevDocTitle,
  type DevDocTree,
  type DevDocTreeBranch,
  devBranchSlug,
  showsRepositorySplit,
} from '@polaris/schema';

/** 레포 고르기의 "레포 없음" 값 */
export const NO_REPOSITORY = 'none';

export interface NewDevDocForm {
  /** 레포가 2개 이상일 때만 쓴다. 레포 id 또는 NO_REPOSITORY */
  repositoryId: string;
  /** 고른 레포에 폴더가 있으면 그중 하나 */
  branchId: string;
  /** 고른 레포에 폴더가 없으면 이름을 적어 새로 만든다 */
  branchName: string;
  category: DevDocCategory;
  title: string;
}

export function initialNewDevDocForm(tree: DevDocTree): NewDevDocForm {
  const repositoryId = tree.repositories[0]?.id ?? NO_REPOSITORY;
  const form: NewDevDocForm = {
    repositoryId,
    branchId: '',
    branchName: '',
    category: 'design',
    title: '',
  };
  return { ...form, branchId: branchesFor(tree, form)[0]?.id ?? '' };
}

function inRepository(
  branch: DevDocTreeBranch,
  repositoryId: string,
  known: ReadonlySet<string>,
): boolean {
  const id = branch.repository?.id;
  if (repositoryId === NO_REPOSITORY) {
    return id === undefined || !known.has(id);
  }
  return id === repositoryId;
}

/** 고를 수 있는 폴더: 보관이 아닌 것. 레포가 2개 이상이면 고른 레포의 폴더만 */
export function branchesFor(
  tree: DevDocTree,
  form: Pick<NewDevDocForm, 'repositoryId'>,
): DevDocTreeBranch[] {
  const active = tree.branches.filter(
    ({ status }) => status === DevBranchStatus.enum.active,
  );
  if (!showsRepositorySplit(tree.repositories.length)) {
    return active;
  }
  const known = new Set(tree.repositories.map(({ id }) => id));
  return active.filter((branch) =>
    inRepository(branch, form.repositoryId, known),
  );
}

/** 레포를 바꾸면 그 레포의 첫 폴더를 고른다 */
export function withRepository(
  tree: DevDocTree,
  form: NewDevDocForm,
  repositoryId: string,
): NewDevDocForm {
  const next = { ...form, repositoryId };
  return { ...next, branchId: branchesFor(tree, next)[0]?.id ?? '' };
}

/** 미리보기용 폴더 slug와 레포 별칭 */
export function previewLocation(
  tree: DevDocTree,
  form: NewDevDocForm,
): { branchSlug: string; repositoryAlias: string | null } {
  const split = showsRepositorySplit(tree.repositories.length);
  const repositoryAlias = split
    ? (tree.repositories.find(({ id }) => id === form.repositoryId)?.alias ??
      null)
    : null;
  const branch = branchesFor(tree, form).find(({ id }) => id === form.branchId);
  return {
    repositoryAlias,
    branchSlug: branch?.slug ?? devBranchSlug(form.branchName.trim()),
  };
}

function newBranchRepository(
  tree: DevDocTree,
  form: NewDevDocForm,
): Pick<CreateDevDocInput, 'repositoryId'> {
  if (!showsRepositorySplit(tree.repositories.length)) {
    return {};
  }
  return {
    repositoryId:
      form.repositoryId === NO_REPOSITORY ? null : form.repositoryId,
  };
}

/** 보낼 본문. 빈 제목 · 잘못된 브랜치 이름이면 null */
export function newDevDocBody(
  tree: DevDocTree,
  form: NewDevDocForm,
): CreateDevDocInput | null {
  const title = DevDocTitle.safeParse(form.title);
  if (!title.success) {
    return null;
  }
  const base = { category: form.category, title: title.data };
  const branch = branchesFor(tree, form).find(({ id }) => id === form.branchId);
  if (branch) {
    return { ...base, branchId: branch.id };
  }
  const branchName = DevBranchName.safeParse(form.branchName);
  if (!branchName.success) {
    return null;
  }
  return {
    ...base,
    branchName: branchName.data,
    ...newBranchRepository(tree, form),
  };
}
