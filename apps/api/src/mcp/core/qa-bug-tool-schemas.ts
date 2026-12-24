import {
  CreateQaBugInput,
  OptionalShort,
  OptionalText,
  ProjectKey,
  QA_BUG_ATTACHMENTS_MAX,
  QA_BUG_LINKS_MAX,
  QaBugAttachmentInput,
  QaBugEnvironment,
  QaBugFeatureArea,
  QaBugIntent,
  QaBugKind,
  QaBugLinkInput,
  QaBugListFilter,
  QaBugOwnerPart,
  QaBugRepro,
  QaBugSeq,
  QaBugSeverity,
  QaBugStatus,
  QaBugTitle,
} from '@polaris/schema';
import { z } from 'zod';

const DEFAULT_BUG_LIMIT = 50;
const MAX_BUG_LIMIT = 200;

export const ListQaBugReportsInput = z.strictObject({
  projectKey: ProjectKey,
  qaCaseId: z.uuid().optional(),
  status: QaBugStatus.optional(),
  filter: QaBugListFilter.optional(),
  assigneeId: z.uuid().optional(),
  tcRowId: z.uuid().optional(),
  offset: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).max(MAX_BUG_LIMIT).default(DEFAULT_BUG_LIMIT),
});
export type ListQaBugReportsInput = z.infer<typeof ListQaBugReportsInput>;

export const GetQaBugReportInput = z.strictObject({
  projectKey: ProjectKey,
  bugId: z.uuid().optional(),
  seq: QaBugSeq.optional(),
  bugKey: z.string().trim().min(1).optional(),
  activityOffset: z.number().int().min(0).default(0),
  activityLimit: z
    .number()
    .int()
    .min(1)
    .max(MAX_BUG_LIMIT)
    .default(DEFAULT_BUG_LIMIT),
});
export type GetQaBugReportInput = z.infer<typeof GetQaBugReportInput>;

const CommonDraftFields = {
  projectKey: ProjectKey,
  title: QaBugTitle,
  featureArea: QaBugFeatureArea.nullable().optional(),
  severity: QaBugSeverity.nullable().optional(),
  environment: QaBugEnvironment.nullable().optional(),
  ownerPart: QaBugOwnerPart.nullable().optional(),
  qaCaseId: z.uuid().nullable().optional(),
  links: z.array(QaBugLinkInput).max(QA_BUG_LINKS_MAX).optional(),
  attachments: z
    .array(QaBugAttachmentInput)
    .max(QA_BUG_ATTACHMENTS_MAX)
    .optional(),
};

const BugDraftFields = {
  deviceInfo: OptionalShort,
  repro: QaBugRepro.nullable().optional(),
  reproSteps: OptionalText,
  expectedResult: OptionalText,
  actualResult: OptionalText,
};

const ImprovementDraftFields = {
  currentUi: OptionalText,
  expectedAfter: OptionalText,
  wantedChange: OptionalText,
  requestReason: OptionalText,
  keepImpact: OptionalText,
};

const IncidentDraftFields = {
  symptom: OptionalText,
  impactScope: OptionalText,
  followUp: OptionalText,
  urgentAction: OptionalText,
  rootAction: OptionalText,
};

const BugOnlyKeys = [
  'deviceInfo',
  'repro',
  'reproSteps',
  'expectedResult',
  'actualResult',
] as const;
const ImprovementOnlyKeys = [
  'currentUi',
  'expectedAfter',
  'wantedChange',
  'requestReason',
  'keepImpact',
] as const;
const IncidentOnlyKeys = [
  'symptom',
  'impactScope',
  'followUp',
  'urgentAction',
  'rootAction',
] as const;

const KIND_FORBIDDEN_KEYS: Record<QaBugKind, readonly string[]> = {
  bug: [...ImprovementOnlyKeys, ...IncidentOnlyKeys],
  improvement: [...BugOnlyKeys, ...IncidentOnlyKeys],
  incident: [...BugOnlyKeys, ...ImprovementOnlyKeys],
};

/** 초안 전용 생성 입력 스키마: MCP 호환용 단일 ZodObject로 선언하고 intent 및 종류 불일치 필드를 차단한다 */
export const CreateQaBugDraftToolInput = z
  .strictObject({
    kind: QaBugKind,
    ...CommonDraftFields,
    ...BugDraftFields,
    ...ImprovementDraftFields,
    ...IncidentDraftFields,
  })
  .superRefine((val, ctx) => {
    const record = val as Record<string, unknown>;
    const wrongKey = KIND_FORBIDDEN_KEYS[val.kind].find(
      (key) => record[key] !== undefined && record[key] !== null,
    );
    if (wrongKey !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [wrongKey],
        message: `${val.kind} 종류에는 ${wrongKey} 필드를 쓸 수 없습니다.`,
      });
    }
  });
export type CreateQaBugDraftToolInput = z.infer<
  typeof CreateQaBugDraftToolInput
>;

/** projectKey와 다른 종류의 null 필드를 제거하고 intent를 draft로 고정해 변환한다 */
export function toCreateQaBugDraftPayload(
  input: CreateQaBugDraftToolInput,
): CreateQaBugInput {
  const { projectKey: _projectKey, ...fields } = input;
  const cleaned: Record<string, unknown> = { ...fields };
  for (const key of KIND_FORBIDDEN_KEYS[input.kind]) {
    delete cleaned[key];
  }
  return CreateQaBugInput.parse({
    ...cleaned,
    intent: QaBugIntent.enum.draft,
  });
}
