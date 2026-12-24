import { z } from 'zod';
import {
  OptionalShort,
  OptionalText,
  QA_BUG_FIX_LINKS_MAX,
  QA_BUG_TEXT_MAX,
  QA_BUG_VIA_MAX,
  QaBugEnvironment,
  QaBugLinkKind,
  QaBugPerson,
  QaBugReport,
} from './qa-bug.ts';
import { QaBugBranchLinkInput, QaBugGitHubLinkInput } from './qa-bug-input.ts';

const RequiredText = z.string().trim().min(1).max(QA_BUG_TEXT_MAX);
const OptionalVia = z.string().trim().max(QA_BUG_VIA_MAX).nullable().optional();

export const QaBugFixLinkInput = z.discriminatedUnion('kind', [
  QaBugBranchLinkInput,
  QaBugGitHubLinkInput,
]);
export type QaBugFixLinkInput = z.infer<typeof QaBugFixLinkInput>;

export const QaBugFixLink = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(QaBugLinkKind.enum.branch),
    label: z.string(),
    devBranchId: z.uuid(),
  }),
  z.object({
    kind: z.literal(QaBugLinkKind.enum.github_pr),
    label: z.string(),
    url: z.string(),
  }),
]);
export type QaBugFixLink = z.infer<typeof QaBugFixLink>;

export const QaBugFix = z.object({
  id: z.uuid(),
  round: z.int().positive(),
  cause: z.string(),
  action: z.string(),
  extraAction: z.string().nullable(),
  deploy: z.string().nullable(),
  links: z.array(QaBugFixLink),
  via: z.string().nullable(),
  failMemo: z.string().nullable(),
  failEnvironment: QaBugEnvironment.nullable(),
  failBy: QaBugPerson.nullable(),
  createdBy: QaBugPerson,
  createdAt: z.iso.datetime(),
});
export type QaBugFix = z.infer<typeof QaBugFix>;

export const QaBugActivity = z.object({
  id: z.uuid(),
  actor: QaBugPerson,
  via: z.string().nullable(),
  body: z.string(),
  createdAt: z.iso.datetime(),
});
export type QaBugActivity = z.infer<typeof QaBugActivity>;

export const QaBugDetail = QaBugReport.extend({
  assignedBy: QaBugPerson.nullable(),
  fixRound: z.int().nonnegative(),
  fixes: z.array(QaBugFix),
  activities: z.array(QaBugActivity),
});
export type QaBugDetail = z.infer<typeof QaBugDetail>;

export const AssignQaBugInput = z.object({
  assigneeId: z.uuid(),
  via: OptionalVia,
});
export type AssignQaBugInput = z.infer<typeof AssignQaBugInput>;

/** 담당 바꾸기, 웹 전용이라 via 없음 */
export const ReassignQaBugInput = z.object({ assigneeId: z.uuid() });
export type ReassignQaBugInput = z.infer<typeof ReassignQaBugInput>;

export const NeedsReproQaBugInput = z.object({
  memo: RequiredText,
  via: OptionalVia,
});
export type NeedsReproQaBugInput = z.infer<typeof NeedsReproQaBugInput>;

/** 보류 사유, L07-4 */
export const QaBugHoldReason = z.enum([
  'not_reproducible',
  'intended',
  'duplicate',
  'next_release',
]);
export type QaBugHoldReason = z.infer<typeof QaBugHoldReason>;

export const QA_BUG_HOLD_REASON_LABEL: Readonly<
  Record<QaBugHoldReason, string>
> = {
  not_reproducible: '재현 안 됨',
  intended: '의도된 동작',
  duplicate: '중복',
  next_release: '다음 배포로',
};

/** 보류, 웹 전용이라 via 없음 */
export const HoldQaBugInput = z.object({
  reason: QaBugHoldReason,
  memo: RequiredText,
});
export type HoldQaBugInput = z.infer<typeof HoldQaBugInput>;

export const StartFixQaBugInput = z.object({
  via: OptionalVia,
});
export type StartFixQaBugInput = z.infer<typeof StartFixQaBugInput>;

export const FixQaBugInput = z.object({
  cause: RequiredText,
  action: RequiredText,
  extraAction: OptionalText,
  deploy: OptionalShort,
  links: z.array(QaBugFixLinkInput).max(QA_BUG_FIX_LINKS_MAX).optional(),
  via: OptionalVia,
});
export type FixQaBugInput = z.infer<typeof FixQaBugInput>;

export const QaBugReverifyResult = z.enum(['pass', 'fail']);
export type QaBugReverifyResult = z.infer<typeof QaBugReverifyResult>;

export const ReverifyQaBugInput = z
  .object({
    result: QaBugReverifyResult,
    environment: QaBugEnvironment,
    memo: OptionalText,
    via: OptionalVia,
  })
  .superRefine((value, ctx) => {
    if (value.result === QaBugReverifyResult.enum.fail && !value.memo) {
      ctx.addIssue({
        code: 'custom',
        path: ['memo'],
        message: '재검증 실패 메모가 필요합니다.',
      });
    }
  });
export type ReverifyQaBugInput = z.infer<typeof ReverifyQaBugInput>;

export const CommentQaBugInput = z.object({
  body: RequiredText,
  via: OptionalVia,
});
export type CommentQaBugInput = z.infer<typeof CommentQaBugInput>;

export const QaBugAssigneeOption = z.object({
  userId: z.uuid(),
  name: z.string(),
  fixCount: z.int().nonnegative(),
});
export type QaBugAssigneeOption = z.infer<typeof QaBugAssigneeOption>;

export const QaBugAssigneeOptions = z.object({
  items: z.array(QaBugAssigneeOption),
});
export type QaBugAssigneeOptions = z.infer<typeof QaBugAssigneeOptions>;
