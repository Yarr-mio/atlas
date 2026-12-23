import { z } from 'zod';
import { DEV_DOC_TITLE_MAX, DevBranchName, DevDocStatus } from './dev-doc.ts';
import { AnchorKind } from './link.ts';
import { LinkTarget, LinkTargetRef } from './link-target.ts';
import { ProjectParam } from './project.ts';

/** 개발 담당 · 개발 문서 연결이 있는 기획 항목(CD-3 · CD-4 · CD-5): FR과 화면(최상위 프레임)만 */
export const DevLinkItemKind = AnchorKind.extract(['requirement', 'screen']);
export type DevLinkItemKind = z.infer<typeof DevLinkItemKind>;

/** 그 기획 문서 항목들의 개발 담당 · 연결된 개발 문서를 묻는다 */
export const DevLinkQuery = z.object({ documentId: z.uuid() });
export type DevLinkQuery = z.infer<typeof DevLinkQuery>;

const DevLinkPerson = z.object({ id: z.uuid(), name: z.string() });

/** 연결된 개발 문서 하나(CD-6 상태 칩). 영구 삭제된 문서는 이름 사본만 남는다 */
export const DevLinkDoc = z.object({
  devDocId: z.uuid(),
  title: z.string(),
  /** 영구 삭제된 문서는 title과 같은 이름 사본 */
  fileName: z.string(),
  /** 상태가 비었거나 고정 문서면 null("상태 없음") */
  status: DevDocStatus.nullable(),
  /** 휴지통에 있거나 영구 삭제됨("대상 삭제됨") */
  deleted: z.boolean(),
});
export type DevLinkDoc = z.infer<typeof DevLinkDoc>;

/** 기획 항목 하나의 개발 쪽: 개발 담당 1명(CD-3)과 연결된 개발 문서 */
export const DevLinkItem = z.object({
  itemKey: z.uuid(),
  assignee: DevLinkPerson.nullable(),
  devDocs: z.array(DevLinkDoc),
});
export type DevLinkItem = z.infer<typeof DevLinkItem>;

/** 살아 있는 FR · 화면마다 한 줄. 담당 · 연결이 없어도 들어 있다 */
export const DevLinkList = z.object({ items: z.array(DevLinkItem) });
export type DevLinkList = z.infer<typeof DevLinkList>;

export const DevAssigneeParam = ProjectParam.extend({
  documentId: z.uuid(),
  itemKey: z.uuid(),
});
export type DevAssigneeParam = z.infer<typeof DevAssigneeParam>;

/** 개발 담당 지정(CD-3). null이면 해제 */
export const SetDevAssigneeInput = z.object({ userId: z.uuid().nullable() });
export type SetDevAssigneeInput = z.infer<typeof SetDevAssigneeInput>;

/** 이 개발 문서로 이어진 기획 항목(D01 속성 패널). 연결은 기획 문서 Y.Doc에 있다 */
export const PlanningLinkList = z.object({ items: z.array(LinkTarget) });
export type PlanningLinkList = z.infer<typeof PlanningLinkList>;

/** 개발 쪽에서 연결 · 해제할 기획 항목. 서버가 그 기획 문서 Y.Doc에 넣고 뺀다 */
export const PlanningLinkInput = LinkTargetRef;
export type PlanningLinkInput = z.infer<typeof PlanningLinkInput>;

/**
 * 새 개발 문서의 기획 연결 제안을 묻는다(D-17). 폴더는 새 문서와 같게 id 또는 이름(없는 폴더여도 된다)으로 준다.
 * 제목이 비면 제목 일치 후보만 빠진다
 */
export const PlanningSuggestionQuery = z
  .object({
    branchId: z.uuid().optional(),
    branchName: DevBranchName.optional(),
    repositoryId: z.uuid().optional(),
    title: z.string().trim().max(DEV_DOC_TITLE_MAX).optional(),
  })
  .refine((v) => (v.branchId === undefined) !== (v.branchName === undefined), {
    message: 'branchId · branchName 중 하나만 준다',
  });
export type PlanningSuggestionQuery = z.infer<typeof PlanningSuggestionQuery>;

/** 제안 근거(D-17). 강한 순서: 브랜치 이름의 이슈 → 같은 폴더 문서 → 제목 일치 */
export const PlanningSuggestionReasonKind = z.enum([
  'branch_issue',
  'folder_docs',
  'title',
]);
export type PlanningSuggestionReasonKind = z.infer<
  typeof PlanningSuggestionReasonKind
>;

export const PlanningSuggestionReason = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(PlanningSuggestionReasonKind.enum.branch_issue),
    /** 이 항목을 이은 이슈들(`ATLAS-21`) */
    issueKeys: z.array(z.string()).min(1),
  }),
  z.object({
    kind: z.literal(PlanningSuggestionReasonKind.enum.folder_docs),
    /** 이 항목과 이어진 같은 폴더 문서 수 */
    count: z.number().int().positive(),
  }),
  z.object({ kind: z.literal(PlanningSuggestionReasonKind.enum.title) }),
]);
export type PlanningSuggestionReason = z.infer<typeof PlanningSuggestionReason>;

/** 후보 하나와 그 근거 모두(강한 순서) */
export const PlanningSuggestion = z.object({
  target: LinkTarget,
  reasons: z.array(PlanningSuggestionReason).min(1),
});
export type PlanningSuggestion = z.infer<typeof PlanningSuggestion>;

/** 근거가 강한 후보부터 */
export const PlanningSuggestionList = z.object({
  items: z.array(PlanningSuggestion),
});
export type PlanningSuggestionList = z.infer<typeof PlanningSuggestionList>;
