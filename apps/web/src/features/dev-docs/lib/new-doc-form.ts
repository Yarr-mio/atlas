import {
  COMMON_DEV_DOC_FOLDER,
  type CreateCommonDevDocInput,
  type CreateDevDocInput,
  DEV_DOC_CATEGORY_LABEL,
  DevBranchName,
  DevBranchStatus,
  type DevDocCategory,
  DevDocTitle,
  type DevDocTree,
  type DevDocTreeBranch,
  devBranchSlug,
  devDocBaseFileName,
  devDocDate,
  showsRepositorySplit,
} from '@polaris/schema';
import { NO_REPOSITORY_LABEL } from '@/features/dev-docs/lib/path';

/** 위치 칸의 특별한 값: 공통 문서 · 새 브랜치 폴더(그 밖의 값은 폴더 id) */
export const NewDocLocation = {
  Common: 'common',
  NewBranch: 'new-branch',
} as const;

const PATH_SEPARATOR = '/';
const LOCATION_SEPARATOR = ' · ';
const DEFAULT_CATEGORY: DevDocCategory = 'design';
const COMMON_LOCATION_LABEL = '공통 문서';
const NEW_BRANCH_LABEL = '새 브랜치 폴더…';

export interface NewDevDocForm {
  /** NewDocLocation 값 또는 폴더 id */
  location: string;
  /** 새 폴더의 레포. 레포가 2개 이상이면 직접 고른다(처음엔 비어 있음) */
  repositoryId: string;
  /** 새 폴더의 브랜치 이름 */
  branchName: string;
  category: DevDocCategory;
  title: string;
}

export interface LocationOption {
  value: string;
  label: string;
}

/** 고를 수 있는 폴더: 보관이 아닌 것 */
function activeBranches(tree: DevDocTree): DevDocTreeBranch[] {
  return tree.branches.filter(
    ({ status }) => status === DevBranchStatus.enum.active,
  );
}

function chosenBranch(
  tree: DevDocTree,
  form: NewDevDocForm,
): DevDocTreeBranch | undefined {
  return activeBranches(tree).find(({ id }) => id === form.location);
}

/** 처음 값: 공통 문서로 열었으면 공통, 아니면 첫 폴더(없으면 새 폴더) */
export function initialNewDevDocForm(
  tree: DevDocTree,
  common = false,
): NewDevDocForm {
  const firstBranch = activeBranches(tree)[0]?.id;
  return {
    location: common
      ? NewDocLocation.Common
      : (firstBranch ?? NewDocLocation.NewBranch),
    repositoryId: '',
    branchName: '',
    category: DEFAULT_CATEGORY,
    title: '',
  };
}

/** 위치 칸(D03): 공통 문서 → 폴더(레포 2개 이상이면 `별칭 · 브랜치`) → 새 브랜치 폴더 */
export function locationOptions(tree: DevDocTree): LocationOption[] {
  const split = showsRepositorySplit(tree.repositories.length);
  return [
    { value: NewDocLocation.Common, label: COMMON_LOCATION_LABEL },
    ...activeBranches(tree).map(({ id, name, repository }) => ({
      value: id,
      label: split
        ? [repository?.alias ?? NO_REPOSITORY_LABEL, name].join(
            LOCATION_SEPARATOR,
          )
        : name,
    })),
    { value: NewDocLocation.NewBranch, label: NEW_BRANCH_LABEL },
  ];
}

export function isCommonLocation(form: NewDevDocForm): boolean {
  return form.location === NewDocLocation.Common;
}

export function isNewBranchLocation(form: NewDevDocForm): boolean {
  return form.location === NewDocLocation.NewBranch;
}

/** 레포 별칭(2개 이상일 때만)과 폴더 slug */
function branchPathOf(tree: DevDocTree, form: NewDevDocForm): string[] {
  const split = showsRepositorySplit(tree.repositories.length);
  const branch = chosenBranch(tree, form);
  const repositoryId = branch ? branch.repository?.id : form.repositoryId;
  const alias = tree.repositories.find(({ id }) => id === repositoryId)?.alias;
  const slug = branch?.slug ?? devBranchSlug(form.branchName.trim());
  return split ? [alias ?? NO_REPOSITORY_LABEL, slug] : [slug];
}

/**
 * 파일명 미리보기(D03): 서버가 실제로 만들 이름(소문자 slug, 확장자 없음 — 트리 · 머리와 같다).
 * 공통 문서는 `공통/YYYY-MM-DD-<slug>`, 폴더 문서는 `[별칭/]<폴더>/<카테고리>/YYYY-MM-DD-<slug>`.
 * 같은 이름이 있으면 서버가 `-2`를 붙인다
 */
export function newDocPathPreview(
  tree: DevDocTree,
  form: NewDevDocForm,
  now: Date,
): string {
  const fileName = devDocBaseFileName(devDocDate(now), form.title);
  const segments = isCommonLocation(form)
    ? [COMMON_DEV_DOC_FOLDER, fileName]
    : [
        ...branchPathOf(tree, form),
        DEV_DOC_CATEGORY_LABEL[form.category],
        fileName,
      ];
  return segments.join(PATH_SEPARATOR);
}

export type NewDocRequest =
  | { common: true; input: CreateCommonDevDocInput }
  | { common: false; input: CreateDevDocInput };

/** 새 폴더 요청의 레포: 2개 이상이면 고른 레포가 있어야 하고, 1개 이하면 서버가 정한다(D-7) */
function newBranchRepository(
  tree: DevDocTree,
  form: NewDevDocForm,
): { repositoryId?: string } | null {
  if (!showsRepositorySplit(tree.repositories.length)) {
    return {};
  }
  return tree.repositories.some(({ id }) => id === form.repositoryId)
    ? { repositoryId: form.repositoryId }
    : null;
}

/** 문서가 들어갈 폴더: 있는 폴더의 id 또는 새 폴더의 이름 · 레포 */
export type FolderTarget =
  { branchId: string } | { branchName: string; repositoryId?: string };

/** 공통 문서이거나, 브랜치 이름이 잘못됐거나, 레포를 고르지 않았으면 null */
export function folderTarget(
  tree: DevDocTree,
  form: NewDevDocForm,
): FolderTarget | null {
  if (isCommonLocation(form)) {
    return null;
  }
  const branch = chosenBranch(tree, form);
  if (branch) {
    return { branchId: branch.id };
  }
  const branchName = DevBranchName.safeParse(form.branchName);
  const repository = newBranchRepository(tree, form);
  return branchName.success && repository !== null
    ? { branchName: branchName.data, ...repository }
    : null;
}

/** 보낼 요청. 빈 제목 · 잘못된 브랜치 이름 · 고르지 않은 레포면 null */
export function newDocRequest(
  tree: DevDocTree,
  form: NewDevDocForm,
): NewDocRequest | null {
  const title = DevDocTitle.safeParse(form.title);
  if (!title.success) {
    return null;
  }
  if (isCommonLocation(form)) {
    return { common: true, input: { title: title.data } };
  }
  const folder = folderTarget(tree, form);
  return (
    folder && {
      common: false,
      input: { category: form.category, title: title.data, ...folder },
    }
  );
}
