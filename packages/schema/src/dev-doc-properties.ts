import { z } from 'zod';
import {
  DevBranchRepository,
  DevBranchStatus,
  DevDocCategory,
  DevDocKind,
  DevDocParam,
  DevDocPerson,
  DevDocStatus,
} from './dev-doc.ts';
import { ProjectParam } from './project.ts';

export const DEV_DOC_TAG_MAX = 40;
export const DEV_DOC_TAGS_MAX = 20;

export const DevDocTag = z.string().trim().min(1).max(DEV_DOC_TAG_MAX);

const DevDocTags = z
  .array(DevDocTag)
  .max(DEV_DOC_TAGS_MAX)
  .refine((tags) => new Set(tags).size === tags.length, {
    message: '태그가 중복되었습니다.',
  });

/** dev_doc.properties(jsonb)의 자유 속성. 비어 있는 칸은 기본값으로 읽는다 */
export const DevDocFreeProperties = z.object({
  status: DevDocStatus.nullable().catch(null).default(null),
  tags: z.array(z.string()).catch([]).default([]),
});
export type DevDocFreeProperties = z.infer<typeof DevDocFreeProperties>;

/** 자유 속성 수정. 준 칸만 바꾼다. status null은 상태 지우기 */
export const UpdateDevDocPropertiesInput = z
  .object({
    status: DevDocStatus.nullable().optional(),
    tags: DevDocTags.optional(),
  })
  .refine((v) => v.status !== undefined || v.tags !== undefined, {
    message: 'status · tags 중 하나는 있어야 한다',
  });
export type UpdateDevDocPropertiesInput = z.infer<
  typeof UpdateDevDocPropertiesInput
>;

/** 담당이 어디에 붙는지: 브랜치 폴더 문서는 폴더 담당(D-7), 공통 문서는 문서 담당(D-15) */
export const DevDocAssigneeScope = z.enum(['folder', 'document']);
export type DevDocAssigneeScope = z.infer<typeof DevDocAssigneeScope>;

/** 오른쪽 속성 패널(D-3): 시스템 속성(수정 불가) · 자유 속성 · 담당 */
export const DevDocProperties = z.object({
  devDocId: z.uuid(),
  kind: DevDocKind,
  repository: DevBranchRepository.nullable(),
  branch: z
    .object({
      id: z.uuid(),
      name: z.string(),
      slug: z.string(),
      status: DevBranchStatus,
    })
    .nullable(),
  category: DevDocCategory.nullable(),
  date: z.iso.date().nullable(),
  /** 고정 문서는 status가 없다(false) */
  statusApplies: z.boolean(),
  status: DevDocStatus.nullable(),
  tags: z.array(z.string()),
  assignees: z.object({
    scope: DevDocAssigneeScope,
    people: z.array(DevDocPerson),
  }),
});
export type DevDocProperties = z.infer<typeof DevDocProperties>;

export const DevDocAssigneeParam = DevDocParam.extend({ userId: z.uuid() });
export type DevDocAssigneeParam = z.infer<typeof DevDocAssigneeParam>;

export const DevBranchParam = ProjectParam.extend({ branchId: z.uuid() });
export type DevBranchParam = z.infer<typeof DevBranchParam>;

export const DevBranchAssigneeParam = DevBranchParam.extend({
  userId: z.uuid(),
});
export type DevBranchAssigneeParam = z.infer<typeof DevBranchAssigneeParam>;

/** 폴더 메뉴의 보관 · 되살리기(D-7). 보관해도 문서는 편집된다 */
export const UpdateDevBranchInput = z.object({ status: DevBranchStatus });
export type UpdateDevBranchInput = z.infer<typeof UpdateDevBranchInput>;

/**
 * 사이드바 트리 보기 설정(D-8 · D04 · D9). 사용자 설정(user_preference)으로 프로젝트마다 기억한다.
 * 상태 · 레포는 여러 개 고르고 비어 있으면 전체다. 레포 필터는 레포 2개 이상일 때만 보이고 공통 문서 묶음은 늘 보인다.
 * 접은 브랜치 폴더 · 카테고리도 같이 기억한다
 */
/** 접은 카테고리 하나(폴더 안 카테고리) */
export const CollapsedDevDocCategory = z.object({
  branchId: z.uuid(),
  category: DevDocCategory,
});
export type CollapsedDevDocCategory = z.infer<typeof CollapsedDevDocCategory>;

export const DevDocFilter = z.object({
  mine: z.boolean(),
  statuses: z.array(DevDocStatus),
  repositoryIds: z.array(z.uuid()),
  showArchived: z.boolean(),
  collapsedBranchIds: z.array(z.uuid()),
  /** W13-fix6에 더했다. 그 전에 저장된 설정에는 없어 비어 있는 것으로 읽는다 */
  collapsedCategories: z.array(CollapsedDevDocCategory).default([]),
});
export type DevDocFilter = z.infer<typeof DevDocFilter>;

export const DEFAULT_DEV_DOC_FILTER: DevDocFilter = {
  mine: false,
  statuses: [],
  repositoryIds: [],
  showArchived: false,
  collapsedBranchIds: [],
  collapsedCategories: [],
};

/** W11-03에 저장된 한 개짜리 필터(상태 · 레포 하나씩) */
const LegacyDevDocFilter = z.object({
  mine: z.boolean(),
  status: DevDocStatus.nullable(),
  repositoryId: z.uuid().nullable(),
  showArchived: z.boolean(),
});

function listOf<T>(value: T | null): T[] {
  return value === null ? [] : [value];
}

/** 저장된 설정 읽기: 지금 모양, 아니면 옛 한 개짜리 모양을 여러 개로 바꾼다. 둘 다 아니면 기본값 */
export function readDevDocFilter(value: unknown): DevDocFilter {
  const current = DevDocFilter.safeParse(value);
  if (current.success) {
    return current.data;
  }
  const legacy = LegacyDevDocFilter.safeParse(value);
  if (!legacy.success) {
    return DEFAULT_DEV_DOC_FILTER;
  }
  const { mine, status, repositoryId, showArchived } = legacy.data;
  return {
    ...DEFAULT_DEV_DOC_FILTER,
    mine,
    statuses: listOf(status),
    repositoryIds: listOf(repositoryId),
    showArchived,
  };
}
