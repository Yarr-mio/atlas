import { z } from 'zod';
import { PlanningDocumentParam, PlanningKind } from './project.ts';
import { ProposalOpKind } from './proposal-ops.ts';

export * from './proposal-ops.ts';

export const DOCUMENT_PROPOSAL_OPEN_LIMIT = 20;
export const PROPOSAL_INTENT_MAX = 500;
export const PROPOSAL_LIST_LIMIT = 50;

export const DocumentProposalStatus = z.enum([
  'open',
  'accepted',
  'rejected',
  'conflicted',
]);
export type DocumentProposalStatus = z.infer<typeof DocumentProposalStatus>;

export const DocumentProposalParam = PlanningDocumentParam.extend({
  proposalId: z.uuid(),
});
export type DocumentProposalParam = z.infer<typeof DocumentProposalParam>;

export const DocumentProposalChangeParam = PlanningDocumentParam.extend({
  changeId: z.uuid(),
});
export type DocumentProposalChangeParam = z.infer<
  typeof DocumentProposalChangeParam
>;

/** 변경을 펼쳤을 때 보여 줄 전체 내용. 추가는 전이, 삭제는 후가 null이다 */
export const DocumentProposalChangeDetail = z.object({
  before: z.string().nullable(),
  after: z.string().nullable(),
});
export type DocumentProposalChangeDetail = z.infer<
  typeof DocumentProposalChangeDetail
>;

export const DocumentProposalChangeSummary = z.object({
  opKind: ProposalOpKind,
  label: z.string(),
  targetLabel: z.string().optional(),
  before: z.string().optional(),
  after: z.string().optional(),
  /** 길어서 웹의 제안 검토에만 싣는다. 바뀌는 글이 없으면 없다 */
  detail: DocumentProposalChangeDetail.optional(),
});
export type DocumentProposalChangeSummary = z.infer<
  typeof DocumentProposalChangeSummary
>;

export const DocumentProposalActor = z.object({
  userId: z.uuid(),
  name: z.string(),
  via: z.string().nullable(),
});
export type DocumentProposalActor = z.infer<typeof DocumentProposalActor>;

export const DocumentProposalItem = z.object({
  id: z.uuid(),
  documentId: z.uuid(),
  kind: PlanningKind,
  status: DocumentProposalStatus,
  intent: z.string(),
  baseRev: z.string(),
  opsCount: z.number().int().nonnegative(),
  changes: z.array(DocumentProposalChangeSummary),
  author: DocumentProposalActor,
  conflicted: z.boolean(),
  conflictAnchors: z.array(z.string()),
  /** 무엇이 어긋났는지 사람이 읽는 말. conflictAnchors는 내부 이름이라 화면에 보이지 않는다 */
  conflictReasons: z.array(z.string()),
  resolvedBy: z.object({ userId: z.uuid(), name: z.string() }).nullable(),
  resolvedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type DocumentProposalItem = z.infer<typeof DocumentProposalItem>;

export const DocumentProposalList = z.object({
  items: z.array(DocumentProposalItem),
  openCount: z.number().int().nonnegative(),
});
export type DocumentProposalList = z.infer<typeof DocumentProposalList>;

export const RevertiblePlanningChangeItem = z.object({
  changeId: z.uuid(),
  at: z.iso.datetime(),
  actors: z.array(DocumentProposalActor),
  opsCount: z.number().int().nonnegative(),
  revertedAt: z.iso.datetime().nullable(),
});
export type RevertiblePlanningChangeItem = z.infer<
  typeof RevertiblePlanningChangeItem
>;

export const RevertiblePlanningChangeList = z.object({
  items: z.array(RevertiblePlanningChangeItem),
});
export type RevertiblePlanningChangeList = z.infer<
  typeof RevertiblePlanningChangeList
>;

export const PlanningAgentEditResult = z.object({
  documentId: z.uuid(),
  kind: PlanningKind,
  policy: z.string(),
  applied: z
    .object({
      opsCount: z.number().int().nonnegative(),
      changeId: z.uuid().nullable(),
      rev: z.string(),
      createdIds: z.array(z.string()),
    })
    .nullable(),
  proposal: z
    .object({
      id: z.uuid(),
      status: DocumentProposalStatus,
      opsCount: z.number().int().nonnegative(),
      changes: z.array(DocumentProposalChangeSummary),
      /** 에이전트가 이어서 할 일. 제안된 항목은 수락 전까지 문서에 없다 */
      notice: z.string(),
    })
    .nullable(),
});
export type PlanningAgentEditResult = z.infer<typeof PlanningAgentEditResult>;

export const AcceptProposalResult = z.object({
  proposalId: z.uuid(),
  status: DocumentProposalStatus,
  changeId: z.uuid().nullable(),
});
export type AcceptProposalResult = z.infer<typeof AcceptProposalResult>;

export const RejectProposalResult = z.object({
  proposalId: z.uuid(),
  status: DocumentProposalStatus,
});
export type RejectProposalResult = z.infer<typeof RejectProposalResult>;
