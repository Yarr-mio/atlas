import {
  AssignQaBugInput,
  HoldQaBugInput,
  PatchQaBugInput,
  QA_BUG_ATTACHMENTS_MAX,
  QA_BUG_LINKS_MAX,
  QaBugAttachmentInput,
  QaBugEnvironment,
  QaBugFeatureArea,
  QaBugLinkInput,
  QaBugOwnerPart,
  QaBugSeverity,
  QaBugTitle,
} from '@polaris/schema';
import { z } from 'zod';
import { BugTarget } from '@/mcp/core/qa-bug-flow-schemas.ts';
import {
  BugDraftFields,
  ImprovementDraftFields,
  QaBugDraftKind,
  rejectOtherKindFields,
} from '@/mcp/core/qa-bug-tool-schemas.ts';

const NOTHING_TO_CHANGE = '바꿀 값이 하나 이상 필요합니다.';
const TARGET_KEYS: readonly string[] = [...Object.keys(BugTarget), 'kind'];

const PatchFields = {
  ...BugTarget,
  kind: QaBugDraftKind.describe('저장된 리포트의 종류. 바꿀 수 없음'),
  title: QaBugTitle.optional(),
  featureArea: QaBugFeatureArea.nullable().optional(),
  severity: QaBugSeverity.nullable()
    .optional()
    .describe('kind=bug 전용. 개선 제안은 improvement로 고정'),
  urgent: z.boolean().optional().describe('kind=bug 전용. 긴급 표시'),
  environment: QaBugEnvironment.nullable().optional(),
  ownerPart: QaBugOwnerPart.nullable().optional(),
  links: z
    .array(QaBugLinkInput)
    .max(QA_BUG_LINKS_MAX)
    .optional()
    .describe('보내면 연결 전체를 이 목록으로 바꿈'),
  attachments: z
    .array(QaBugAttachmentInput)
    .max(QA_BUG_ATTACHMENTS_MAX)
    .optional()
    .describe('보내면 첨부 전체를 이 목록으로 바꿈'),
  ...BugDraftFields,
  ...ImprovementDraftFields,
};

function requireChange(val: object, ctx: z.RefinementCtx): void {
  const changed = Object.entries(val).some(
    ([key, value]) => value !== undefined && !TARGET_KEYS.includes(key),
  );
  if (!changed) {
    ctx.addIssue({ code: 'custom', message: NOTHING_TO_CHANGE });
  }
}

export const UpdateQaBugReportInput = z
  .strictObject(PatchFields)
  .superRefine(rejectOtherKindFields)
  .superRefine(requireChange);

export const UpdateQaBugReportDraftInput = z
  .strictObject({
    ...PatchFields,
    qaCaseId: z.uuid().nullable().optional().describe('연결할 QA 건'),
  })
  .superRefine(rejectOtherKindFields)
  .superRefine(requireChange);

export const SubmitQaBugReportInput = z.strictObject(BugTarget);
export const ResubmitQaBugReportInput = z.strictObject(BugTarget);
export const ReopenQaBugInput = z.strictObject(BugTarget);

const assigneeId = AssignQaBugInput.shape.assigneeId.describe(
  '맡길 팀원. list_qa_bug_assignees의 userId',
);
export const AssignQaBugToolInput = z.strictObject({
  ...BugTarget,
  assigneeId,
});
export const ReassignQaBugToolInput = AssignQaBugToolInput;

export const TriageQaBugToolInput = z
  .strictObject({
    ...BugTarget,
    severity: QaBugSeverity.optional(),
    ownerPart: QaBugOwnerPart.nullable().optional(),
  })
  .superRefine(requireChange);

export const HoldQaBugToolInput = z.strictObject({
  ...BugTarget,
  reason: HoldQaBugInput.shape.reason.describe(
    'not_reproducible 재현 안 됨, intended 의도된 동작, duplicate 중복, next_release 다음 배포로',
  ),
  memo: HoldQaBugInput.shape.memo.describe('보류하는 까닭'),
});

/** 도구 전용 칸과 다른 종류의 칸을 뺀 본문 수정 값 */
export function toQaBugPatch(
  input: z.infer<typeof UpdateQaBugReportDraftInput>,
): PatchQaBugInput {
  return PatchQaBugInput.parse(input);
}
