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

const KIND_NOTICE = 'kind에는 bug 또는 improvement만 쓸 수 있습니다.';
const INCIDENT_NOTICE = `장애(incident)는 버그 리포트로 만들 수 없습니다. 웹의 장애 리포트 메뉴에서 작성하도록 안내하세요. ${KIND_NOTICE}`;
const LINE_BREAK_NOTE =
  '여러 줄은 실제 줄바꿈으로 나눕니다(역슬래시 + n 두 글자로 쓰면 그대로 저장됨).';

/** 장애 종류 버그 리포트는 보기 전용이라 초안을 받지 않는다(W17-21) */
export const QaBugDraftKind = z.enum(
  [QaBugKind.enum.bug, QaBugKind.enum.improvement],
  {
    error: ({ input }) =>
      input === QaBugKind.enum.incident ? INCIDENT_NOTICE : KIND_NOTICE,
  },
);
export type QaBugDraftKind = z.infer<typeof QaBugDraftKind>;

const longText = (kind: QaBugDraftKind, label: string) =>
  OptionalText.describe(`kind=${kind} 전용. ${label}. ${LINE_BREAK_NOTE}`);

export const BugDraftFields = {
  deviceInfo: OptionalShort.describe('kind=bug 전용. 기기 정보'),
  repro: QaBugRepro.nullable().optional().describe('kind=bug 전용. 재현 빈도'),
  reproSteps: longText('bug', '재현 절차'),
  expectedResult: longText('bug', '기대 결과'),
  actualResult: longText('bug', '실제 결과'),
};

export const ImprovementDraftFields = {
  currentUi: longText('improvement', '기존 UI · 기능'),
  expectedAfter: longText('improvement', '개선 후 기대 결과'),
  wantedChange: longText('improvement', '개선 원하는 내용'),
  requestReason: longText('improvement', '요청 사유'),
  keepImpact: longText('improvement', '기존 유지 시 영향'),
};

const KIND_FORBIDDEN_KEYS: Record<QaBugDraftKind, readonly string[]> = {
  bug: Object.keys(ImprovementDraftFields),
  improvement: Object.keys(BugDraftFields),
};

/** 도구 설명에 넣는 종류별 칸 안내. 스키마의 칸 목록을 그대로 쓴다 */
export const QA_BUG_DRAFT_FIELD_GUIDE = [
  `bug: ${Object.keys(BugDraftFields).join(', ')}`,
  `improvement: ${Object.keys(ImprovementDraftFields).join(', ')}`,
].join(' / ');

/** 다른 종류의 칸에 값을 넣은 입력 거절 */
export function rejectOtherKindFields(
  val: { kind: QaBugDraftKind },
  ctx: z.RefinementCtx,
): void {
  const record = val as Record<string, unknown>;
  const wrongKey = KIND_FORBIDDEN_KEYS[val.kind].find(
    (key) => record[key] !== undefined && record[key] !== null,
  );
  if (wrongKey !== undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [wrongKey],
      message: `${val.kind} 종류에는 ${wrongKey} 필드를 쓸 수 없습니다. 종류별 필드: ${QA_BUG_DRAFT_FIELD_GUIDE}`,
    });
  }
}

/** 초안 전용 생성 입력 스키마: MCP 호환용 단일 ZodObject로 선언하고 intent 및 종류 불일치 필드를 차단한다 */
export const CreateQaBugDraftToolInput = z
  .strictObject({
    kind: QaBugDraftKind,
    ...CommonDraftFields,
    ...BugDraftFields,
    ...ImprovementDraftFields,
  })
  .superRefine(rejectOtherKindFields);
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
