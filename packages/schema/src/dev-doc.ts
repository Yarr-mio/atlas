import { z } from 'zod';
import { DEV_DOC_CATEGORIES, FIXED_DEV_DOC_KINDS } from './dev-doc-path.ts';
import { PlanningKind, ProjectParam } from './project.ts';
import { ProjectRepository } from './repository.ts';

export const DEV_BRANCH_NAME_MAX = 200;
export const DEV_DOC_TITLE_MAX = 120;

/** document.type 가운데 개발 문서 본문(W11-01). 저장 · 협업 연결은 기획 종류와 이것을 받는다 */
export const DEV_DOC_DOCUMENT_TYPE = 'dev_doc';
export const StoredDocumentType = z.enum([
  ...PlanningKind.options,
  DEV_DOC_DOCUMENT_TYPE,
]);
export type StoredDocumentType = z.infer<typeof StoredDocumentType>;

/** 브랜치 폴더 카테고리(D-2) */
export const DevDocCategory = z.enum(DEV_DOC_CATEGORIES);
export type DevDocCategory = z.infer<typeof DevDocCategory>;

/** 개발 문서 종류(D-14). markdown은 브랜치 폴더 · 공통 자유 문서, 나머지는 공통 고정 문서 */
export const DevDocKind = z.enum(['markdown', ...FIXED_DEV_DOC_KINDS]);
export type DevDocKind = z.infer<typeof DevDocKind>;

/** 개발 문서 본문(document 행)의 버전: 사람용 · AI용 · 구조화(고정 문서) */
export const DocumentVariant = z.enum(['human', 'agent', 'structured']);
export type DocumentVariant = z.infer<typeof DocumentVariant>;

/** 문서 상태(D-3, 2026-11-26 고정). 고정 문서에는 없다 */
export const DevDocStatus = z.enum(['todo', 'in_progress', 'done']);
export type DevDocStatus = z.infer<typeof DevDocStatus>;

/** 브랜치 폴더 상태(D-7). 보관은 트리에서 기본 숨김 */
export const DevBranchStatus = z.enum(['active', 'archived']);
export type DevBranchStatus = z.infer<typeof DevBranchStatus>;

/** git 브랜치 이름. 공백이 없고 `/`로 시작 · 끝나지 않는다 */
export const DevBranchName = z
  .string()
  .trim()
  .min(1)
  .max(DEV_BRANCH_NAME_MAX)
  .regex(/^[^\s/](?:\S*[^\s/])?$/);
export type DevBranchName = z.infer<typeof DevBranchName>;

export const DevDocTitle = z.string().trim().min(1).max(DEV_DOC_TITLE_MAX);
export type DevDocTitle = z.infer<typeof DevDocTitle>;

export const DevDocParam = ProjectParam.extend({ devDocId: z.uuid() });
export type DevDocParam = z.infer<typeof DevDocParam>;

/**
 * 브랜치 폴더 만들기(D11). 레포는 2개 이상이면 필수, 1개면 생략 시 그 레포, 0개면 없음.
 * 만든 사람이 기본 담당이다(D-7)
 */
export const CreateDevBranchInput = z.object({
  name: DevBranchName,
  repositoryId: z.uuid().nullable().optional(),
});
export type CreateDevBranchInput = z.infer<typeof CreateDevBranchInput>;

/**
 * 새 문서(D03). 브랜치 폴더는 id로 고르거나 이름으로 준다(이름이면 없을 때 만든다, D-7).
 * 경로 · 파일명 · 날짜는 서버가 정하고 사람용 버전 document를 만든다
 */
export const CreateDevDocInput = z
  .object({
    branchId: z.uuid().optional(),
    branchName: DevBranchName.optional(),
    repositoryId: z.uuid().nullable().optional(),
    category: DevDocCategory,
    title: DevDocTitle,
  })
  .refine((v) => (v.branchId === undefined) !== (v.branchName === undefined), {
    message: 'branchId · branchName 중 하나만 준다',
  });
export type CreateDevDocInput = z.infer<typeof CreateDevDocInput>;

/** 공통 자유 문서(5절 · D16): 카테고리 · 템플릿 없는 Markdown 본문 하나. 경로 `공통/YYYY-MM-DD-<slug>` */
export const CreateCommonDevDocInput = z.object({ title: DevDocTitle });
export type CreateCommonDevDocInput = z.infer<typeof CreateCommonDevDocInput>;

/** 이름 바꾸기. 파일명은 날짜를 두고 새 제목으로 다시 계산한다. 고정 문서는 거부(CM-1) */
export const RenameDevDocInput = z.object({ title: DevDocTitle });
export type RenameDevDocInput = z.infer<typeof RenameDevDocInput>;

export const DevDocPerson = z.object({
  userId: z.uuid(),
  name: z.string(),
});
export type DevDocPerson = z.infer<typeof DevDocPerson>;

/** 폴더가 속한 레포. 해제된 레포의 폴더는 null("레포 없음") */
export const DevBranchRepository = z.object({
  id: z.uuid(),
  alias: z.string(),
  fullName: z.string(),
});
export type DevBranchRepository = z.infer<typeof DevBranchRepository>;

export const DevBranch = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  status: DevBranchStatus,
  repository: DevBranchRepository.nullable(),
  assignees: z.array(DevDocPerson),
  createdAt: z.iso.datetime(),
});
export type DevBranch = z.infer<typeof DevBranch>;

/** 트리의 문서 한 줄(사람용 · AI용 유무 표시는 없앴다, 2026-12-22 사용자 결정) */
export const DevDocTreeDoc = z.object({
  id: z.uuid(),
  title: z.string(),
  fileName: z.string(),
  category: DevDocCategory,
  /** 자유 속성 status(D-3). 트리 상태 필터가 쓴다 */
  status: DevDocStatus.nullable(),
});
export type DevDocTreeDoc = z.infer<typeof DevDocTreeDoc>;

/** 폴더와 그 안 문서. 문서는 카테고리 순 → 파일명 순 */
export const DevDocTreeBranch = DevBranch.extend({
  docs: z.array(DevDocTreeDoc),
});
export type DevDocTreeBranch = z.infer<typeof DevDocTreeBranch>;

/** 공통 문서 묶음의 한 줄(D-14). 담당 아바타는 보이지 않는다(D-15) */
export const DevDocCommonDoc = z.object({
  id: z.uuid(),
  kind: DevDocKind,
  title: z.string(),
  fileName: z.string(),
  /** 문서 담당 user id(D-15). 사이드바에 그리지 않고 "내 담당" 필터만 쓴다 */
  assigneeIds: z.array(z.uuid()),
  /** 자유 속성 status(D-3). 고정 문서는 늘 null(상태 필터를 받지 않음, D-8) */
  status: DevDocStatus.nullable(),
});
export type DevDocCommonDoc = z.infer<typeof DevDocCommonDoc>;

/**
 * 사이드바 `Area=개발` 트리(D04 · D08). 공통 문서는 고정 4종(CM-1 순) → 자유 문서(파일명 순).
 * 레포는 등록 순, 폴더는 이름 순. 보관 폴더도 담고 웹이 숨긴다
 */
export const DevDocTree = z.object({
  common: z.array(DevDocCommonDoc),
  repositories: z.array(ProjectRepository),
  branches: z.array(DevDocTreeBranch),
});
export type DevDocTree = z.infer<typeof DevDocTree>;

/** 문서 머리(경로 · 레포 줄)와 버전별 document id. 본문 편집기는 document id로 연다 */
export const DevDocHead = z.object({
  id: z.uuid(),
  kind: DevDocKind,
  title: z.string(),
  fileName: z.string(),
  /**
   * 브랜치 폴더 문서는 `<branch-slug>/<카테고리>/<파일명>`(레포 별칭은 웹이 레포 2개 이상일 때 앞에 붙인다),
   * 공통 문서는 `공통/<파일명>`
   */
  path: z.string(),
  /** 공통 문서는 null */
  category: DevDocCategory.nullable(),
  /** 고정 문서는 null */
  date: z.iso.date().nullable(),
  /** 공통 문서는 null */
  branch: z
    .object({
      id: z.uuid(),
      name: z.string(),
      slug: z.string(),
      status: DevBranchStatus,
    })
    .nullable(),
  repository: DevBranchRepository.nullable(),
  /** 브랜치 폴더 문서 · 자유 문서는 human(자유 문서는 본문 하나), 고정 문서는 structured */
  documents: z.object({
    human: z.uuid().nullable(),
    agent: z.uuid().nullable(),
    structured: z.uuid().nullable(),
  }),
  createdAt: z.iso.datetime(),
  /** 이름을 바꾼 뒤 옛 이름으로 남은 링크가 있을 수 있으면 true(같은 이름으로 다시 바꾸면 고친다, D-5) */
  linksPending: z.boolean(),
});
export type DevDocHead = z.infer<typeof DevDocHead>;

/**
 * 이름 바꾸기 응답: 바뀐 문서 머리 + 이 문서를 가리키던 링크를 새 이름으로 다 고쳤는지(D-5).
 * false면 이름은 바뀌었고 링크 일부가 옛 이름으로 남았다. 같은 이름으로 다시 요청하면 남은 링크를 고친다
 */
export const RenameDevDocResult = DevDocHead.extend({
  linksRewritten: z.boolean(),
});
export type RenameDevDocResult = z.infer<typeof RenameDevDocResult>;
