import { z } from 'zod';
import { DevDocExternalLinkKind, parseGitHubLink } from './dev-doc-link.ts';
import { LinkTargetRef } from './link-target.ts';
import {
  OptionalShort,
  OptionalText,
  QA_BUG_ATTACHMENTS_MAX,
  QA_BUG_FEATURE_MAX,
  QA_BUG_FILE_NAME_MAX,
  QA_BUG_LINKS_MAX,
  QA_BUG_TITLE_MAX,
  QaBugEnvironment,
  QaBugIntent,
  QaBugKind,
  QaBugLinkKind,
  QaBugOwnerPart,
  QaBugRepro,
  QaBugSeverity,
} from './qa-bug.ts';

export const QaBugTitle = z.string().trim().min(1).max(QA_BUG_TITLE_MAX);
export const QaBugFeatureArea = z
  .string()
  .trim()
  .min(1)
  .max(QA_BUG_FEATURE_MAX);

export const QaBugTcLinkInput = z.object({
  kind: z.literal(QaBugLinkKind.enum.tc),
  qaCaseId: z.uuid(),
  sheetId: z.uuid(),
  rowId: z.uuid(),
});

export const QaBugPlanningLinkInput = z.object({
  kind: z.literal(QaBugLinkKind.enum.planning),
  anchor: LinkTargetRef,
});

export const QaBugDevDocLinkInput = z.object({
  kind: z.literal(QaBugLinkKind.enum.dev_doc),
  devDocId: z.uuid(),
});

export const QaBugBranchLinkInput = z.object({
  kind: z.literal(QaBugLinkKind.enum.branch),
  devBranchId: z.uuid(),
});

export const QaBugGitHubLinkInput = z.object({
  kind: z.literal(QaBugLinkKind.enum.github_pr),
  url: z
    .string()
    .trim()
    .refine(
      (url) =>
        parseGitHubLink(url)?.kind === DevDocExternalLinkKind.enum.github_pr,
      {
        message: 'GitHub PR 주소가 아닙니다.',
      },
    ),
});

export const QaBugLinkInput = z.discriminatedUnion('kind', [
  QaBugTcLinkInput,
  QaBugPlanningLinkInput,
  QaBugDevDocLinkInput,
  QaBugBranchLinkInput,
  QaBugGitHubLinkInput,
]);
export type QaBugLinkInput = z.infer<typeof QaBugLinkInput>;

export const QaBugAttachmentInput = z.object({
  assetId: z.uuid(),
  fileName: z.string().trim().min(1).max(QA_BUG_FILE_NAME_MAX),
});
export type QaBugAttachmentInput = z.infer<typeof QaBugAttachmentInput>;

const Links = z.array(QaBugLinkInput).max(QA_BUG_LINKS_MAX);
const Attachments = z.array(QaBugAttachmentInput).max(QA_BUG_ATTACHMENTS_MAX);

const ContentWrite = {
  title: QaBugTitle,
  featureArea: QaBugFeatureArea.nullable().optional(),
  severity: QaBugSeverity.nullable().optional(),
  environment: QaBugEnvironment.nullable().optional(),
  ownerPart: QaBugOwnerPart.nullable().optional(),
  /** 긴급 표시, 보완에서 빠지면 저장된 값 유지 */
  urgent: z.boolean().optional(),
  /** 보완에서 빠지면 저장된 연결 유지 */
  links: Links.optional(),
  /** 보완에서 빠지면 저장된 첨부 유지 */
  attachments: Attachments.optional(),
};

const CommonWrite = {
  ...ContentWrite,
  qaCaseId: z.uuid().nullable().optional(),
  /** 초안 수정에서 빠지면 저장된 값을 유지하는 담당 개발자 */
  assigneeId: z.uuid().nullable().optional(),
};

const BugFields = {
  deviceInfo: OptionalShort,
  repro: QaBugRepro.nullable().optional(),
  reproSteps: OptionalText,
  expectedResult: OptionalText,
  actualResult: OptionalText,
};

const ImprovementFields = {
  currentUi: OptionalText,
  expectedAfter: OptionalText,
  wantedChange: OptionalText,
  requestReason: OptionalText,
  keepImpact: OptionalText,
};

/** 장애는 서버가 안내와 함께 거절하도록 종류만 받음, 전용 칸 없음 */
export const CreateQaBugInput = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(QaBugKind.enum.bug),
    intent: QaBugIntent,
    ...CommonWrite,
    ...BugFields,
  }),
  z.object({
    kind: z.literal(QaBugKind.enum.improvement),
    intent: QaBugIntent,
    ...CommonWrite,
    ...ImprovementFields,
  }),
  z.object({
    kind: z.literal(QaBugKind.enum.incident),
    intent: QaBugIntent,
    ...CommonWrite,
  }),
]);
export type CreateQaBugInput = z.infer<typeof CreateQaBugInput>;

export const UpdateQaBugInput = CreateQaBugInput;
export type UpdateQaBugInput = z.infer<typeof UpdateQaBugInput>;

/** 재현 필요 리포트의 본문 보완, 종류와 QA 건은 바꾸지 않음 */
export const SupplementQaBugInput = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(QaBugKind.enum.bug),
    ...ContentWrite,
    ...BugFields,
  }),
  z.object({
    kind: z.literal(QaBugKind.enum.improvement),
    ...ContentWrite,
    ...ImprovementFields,
  }),
  z.object({
    kind: z.literal(QaBugKind.enum.incident),
    ...ContentWrite,
  }),
]);
export type SupplementQaBugInput = z.infer<typeof SupplementQaBugInput>;

const PatchWrite = {
  ...ContentWrite,
  title: QaBugTitle.optional(),
  /** 초안 전용 QA 건 연결 */
  qaCaseId: z.uuid().nullable().optional(),
};

/** 저장된 종류 그대로 보낸 칸만 바꾸는 본문 수정 */
export const PatchQaBugInput = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(QaBugKind.enum.bug),
    ...PatchWrite,
    ...BugFields,
  }),
  z.object({
    kind: z.literal(QaBugKind.enum.improvement),
    ...PatchWrite,
    ...ImprovementFields,
  }),
]);
export type PatchQaBugInput = z.infer<typeof PatchQaBugInput>;
