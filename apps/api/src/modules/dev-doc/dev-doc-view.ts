import {
  commonDevDocPath,
  DEV_DOC_CATEGORIES,
  FIXED_DEV_DOC_KINDS,
  isFixedDevDocKind,
  type DevBranch,
  type DevBranchStatus,
  type DevDocCategory,
  type DevDocKind,
  type DocumentVariant,
  type DevBranchRepository,
  type DevDocCommonDoc,
  type DevDocHead,
  type DevDocTreeDoc,
  devDocPath,
  repositoryFullName,
} from '@polaris/schema';
import { readFreeProperties } from '@/modules/dev-doc/dev-doc-free-properties.ts';

const ISO_DATE_LENGTH = 10;

/** DB date 칸(UTC 자정) → `YYYY-MM-DD` */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, ISO_DATE_LENGTH);
}

export const PERSON_SELECT = {
  member: { select: { user: { select: { id: true, name: true } } } },
} as const;

export const REPOSITORY_SELECT = {
  id: true,
  alias: true,
  owner: true,
  name: true,
  deletedAt: true,
} as const;

/** 버전별 본문 document(사람용 · AI용) */
export const DOCUMENT_SELECT = {
  where: { deletedAt: null },
  select: { id: true, variant: true },
} as const;

/** 폴더 응답에 필요한 칸 */
export const BRANCH_INCLUDE = {
  repository: { select: REPOSITORY_SELECT },
  assignees: { select: PERSON_SELECT, orderBy: { userId: 'asc' as const } },
} as const;

interface RepositoryRow {
  id: string;
  alias: string;
  owner: string;
  name: string;
  deletedAt: Date | null;
}

export interface BranchRow {
  id: string;
  name: string;
  slug: string;
  status: DevBranchStatus;
  createdAt: Date;
  repository: RepositoryRow | null;
  assignees: { member: { user: { id: string; name: string } } }[];
}

interface DocumentRow {
  id: string;
  variant: DocumentVariant | null;
}

export interface TreeDocRow {
  id: string;
  title: string;
  fileName: string;
  category: DevDocCategory | null;
  /** 자유 속성 jsonb(D-3) */
  properties: unknown;
  documents: DocumentRow[];
}

export interface HeadRow {
  id: string;
  kind: DevDocKind;
  title: string;
  fileName: string;
  category: DevDocCategory | null;
  date: Date | null;
  createdAt: Date;
  branch: BranchRow | null;
  documents: DocumentRow[];
}

/** 해제한 레포(deleted_at)의 폴더는 "레포 없음"(D-7) */
export function toBranchRepository(
  row: RepositoryRow | null,
): DevBranchRepository | null {
  if (row === null || row.deletedAt !== null) {
    return null;
  }
  return {
    id: row.id,
    alias: row.alias,
    fullName: repositoryFullName(row.owner, row.name),
  };
}

export function toDevBranch(row: BranchRow): DevBranch {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status,
    repository: toBranchRepository(row.repository),
    assignees: row.assignees.map(({ member }) => ({
      userId: member.user.id,
      name: member.user.name,
    })),
    createdAt: row.createdAt.toISOString(),
  };
}

function documentOf(
  documents: readonly DocumentRow[],
  variant: DocumentVariant,
): string | null {
  return documents.find((document) => document.variant === variant)?.id ?? null;
}

/** 브랜치 폴더 문서만 트리에 들어온다(카테고리가 있다) */
export function toTreeDocs(rows: readonly TreeDocRow[]): DevDocTreeDoc[] {
  return rows
    .flatMap((row) =>
      row.category === null
        ? []
        : [
            {
              id: row.id,
              title: row.title,
              fileName: row.fileName,
              category: row.category,
              status: readFreeProperties(row.id, row.properties).status,
              hasHuman: documentOf(row.documents, 'human') !== null,
              hasAgent: documentOf(row.documents, 'agent') !== null,
            },
          ],
    )
    .sort(
      (a, b) =>
        DEV_DOC_CATEGORIES.indexOf(a.category) -
          DEV_DOC_CATEGORIES.indexOf(b.category) ||
        a.fileName.localeCompare(b.fileName),
    );
}

export interface CommonDocRow {
  id: string;
  kind: DevDocKind;
  title: string;
  fileName: string;
  /** 자유 속성 jsonb(D-3) */
  properties: unknown;
  assignees: { userId: string }[];
}

/** 트리 공통 문서 조회 칸 */
export const COMMON_DOC_SELECT = {
  id: true,
  kind: true,
  title: true,
  fileName: true,
  properties: true,
  assignees: { select: { userId: true }, orderBy: { userId: 'asc' as const } },
} as const;

function toCommonDoc(row: CommonDocRow): DevDocCommonDoc {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    fileName: row.fileName,
    assigneeIds: row.assignees.map(({ userId }) => userId),
    status: isFixedDevDocKind(row.kind)
      ? null
      : readFreeProperties(row.id, row.properties).status,
  };
}

/** 공통 문서 순서: 고정 문서(CM-1 순) 다음 자유 문서(파일명 순, D-14) */
function commonOrder(kind: DevDocKind): number {
  const index = (FIXED_DEV_DOC_KINDS as readonly DevDocKind[]).indexOf(kind);
  return index === -1 ? FIXED_DEV_DOC_KINDS.length : index;
}

export function toCommonDocs(rows: readonly CommonDocRow[]): DevDocCommonDoc[] {
  return rows
    .map(toCommonDoc)
    .sort(
      (a, b) =>
        commonOrder(a.kind) - commonOrder(b.kind) ||
        a.fileName.localeCompare(b.fileName),
    );
}

function headLocation(
  row: HeadRow,
): Pick<DevDocHead, 'path' | 'category' | 'branch' | 'repository'> {
  const { branch, category } = row;
  if (branch === null || category === null) {
    return {
      path: commonDevDocPath(row.fileName),
      category: null,
      branch: null,
      repository: null,
    };
  }
  return {
    path: devDocPath({
      branchSlug: branch.slug,
      category,
      fileName: row.fileName,
    }),
    category,
    branch: {
      id: branch.id,
      name: branch.name,
      slug: branch.slug,
      status: branch.status,
    },
    repository: toBranchRepository(branch.repository),
  };
}

/** 문서 머리. 공통 문서(폴더 없음)는 경로 `공통/<파일명>`, 레포 · 브랜치 없음 */
export function toDevDocHead(row: HeadRow): DevDocHead {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    fileName: row.fileName,
    ...headLocation(row),
    date: row.date === null ? null : toIsoDate(row.date),
    documents: {
      human: documentOf(row.documents, 'human'),
      agent: documentOf(row.documents, 'agent'),
      structured: documentOf(row.documents, 'structured'),
    },
    createdAt: row.createdAt.toISOString(),
  };
}
