import { z } from 'zod';
import { PlanningKind, ProjectParam } from './project.ts';

export const QA_BUG_TITLE_MAX = 200;
export const QA_BUG_TEXT_MAX = 4000;
export const QA_BUG_SHORT_MAX = 500;
export const QA_BUG_FEATURE_MAX = 80;
export const QA_BUG_LINKS_MAX = 20;
export const QA_BUG_ATTACHMENTS_MAX = 10;
export const QA_BUG_FILE_NAME_MAX = 200;
export const QA_BUG_SEQ_MAX = 2_147_483_647;
export const QA_BUG_VIA_MAX = 80;
export const QA_BUG_FIX_LINKS_MAX = 10;
const TC_NUMBER_WIDTH = 2;
const TC_NUMBER_PAD = '0';

/** 화면 문구 버그, 개선 제안, 장애 */
export const QaBugKind = z.enum(['bug', 'improvement', 'incident']);
export type QaBugKind = z.infer<typeof QaBugKind>;

/** 화면 문구 Critical, Major, Minor, Improvement */
export const QaBugSeverity = z.enum([
  'critical',
  'major',
  'minor',
  'improvement',
]);
export type QaBugSeverity = z.infer<typeof QaBugSeverity>;

/** 저장할 심각도, 개선 제안은 Improvement 고정 */
export function qaBugSeverityOf(input: {
  kind: QaBugKind;
  severity?: QaBugSeverity | null;
}): QaBugSeverity | null {
  return input.kind === QaBugKind.enum.improvement
    ? QaBugSeverity.enum.improvement
    : (input.severity ?? null);
}

/** 긴급 표시 화면 문구, 리포트와 받은함 공용 */
export const QA_BUG_URGENT_LABEL = '긴급';

/** 저장할 긴급 표시, 개선 제안은 제외 */
export function qaBugUrgentOf(input: {
  kind: QaBugKind;
  urgent?: boolean;
}): boolean {
  return input.kind !== QaBugKind.enum.improvement && (input.urgent ?? false);
}

/** 화면 문구 작성 중, 재현 필요, 수정 대기, 수정 중, 재검증 대기, 완료, 보류 */
export const QaBugStatus = z.enum([
  'drafting',
  'needs_repro',
  'awaiting_fix',
  'fixing',
  'awaiting_reverify',
  'done',
  'on_hold',
]);
export type QaBugStatus = z.infer<typeof QaBugStatus>;

export const QaBugEnvironment = z.enum(['dev', 'stg', 'prod']);
export type QaBugEnvironment = z.infer<typeof QaBugEnvironment>;

export const QaBugOwnerPart = z.enum([
  'frontend',
  'backend',
  'infra',
  'design',
  'planning',
]);
export type QaBugOwnerPart = z.infer<typeof QaBugOwnerPart>;

export const QaBugRepro = z.enum(['always', 'intermittent', 'once']);
export type QaBugRepro = z.infer<typeof QaBugRepro>;

export const QaBugIntent = z.enum(['draft', 'submit']);
export type QaBugIntent = z.infer<typeof QaBugIntent>;

export const QaBugListFilter = z.enum(['open', 'all']);
export type QaBugListFilter = z.infer<typeof QaBugListFilter>;

export const QaBugLinkKind = z.enum([
  'tc',
  'planning',
  'dev_doc',
  'branch',
  'github_pr',
]);
export type QaBugLinkKind = z.infer<typeof QaBugLinkKind>;

export const QA_BUG_OPEN_EXCLUDED: readonly QaBugStatus[] = [
  'drafting',
  'done',
  'on_hold',
];

/** 담당 개발자를 지정하거나 바꿀 수 있는 상태 */
export const QA_BUG_ASSIGNABLE: readonly QaBugStatus[] = [
  'awaiting_fix',
  'needs_repro',
  'fixing',
  'awaiting_reverify',
];

export const OptionalText = z
  .string()
  .trim()
  .max(QA_BUG_TEXT_MAX)
  .nullable()
  .optional();
export const OptionalShort = z
  .string()
  .trim()
  .max(QA_BUG_SHORT_MAX)
  .nullable()
  .optional();

export const QaBugListQuery = z.object({
  qaCaseId: z.uuid().optional(),
  status: QaBugStatus.optional(),
  filter: QaBugListFilter.optional(),
  assigneeId: z.uuid().optional(),
  /** 이 TC 행이 연결된 리포트만 */
  tcRowId: z.uuid().optional(),
});
export type QaBugListQuery = z.infer<typeof QaBugListQuery>;

export const QaBugSeq = z.coerce.number().int().min(1).max(QA_BUG_SEQ_MAX);
export type QaBugSeq = z.infer<typeof QaBugSeq>;

export const QaBugParam = ProjectParam.extend({
  bugId: z.uuid(),
});
export type QaBugParam = z.infer<typeof QaBugParam>;

export const QaBugSeqParam = ProjectParam.extend({
  seq: QaBugSeq,
});
export type QaBugSeqParam = z.infer<typeof QaBugSeqParam>;

export const QaBugPerson = z.object({
  userId: z.uuid(),
  name: z.string(),
});
export type QaBugPerson = z.infer<typeof QaBugPerson>;

const LinkBase = {
  id: z.uuid(),
  deleted: z.boolean(),
  label: z.string(),
};

export const QaBugLink = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(QaBugLinkKind.enum.tc),
    ...LinkBase,
    qaCaseId: z.uuid(),
    sheetId: z.uuid(),
    rowId: z.uuid(),
    tcNumber: z.string(),
    tcName: z.string(),
  }),
  z.object({
    kind: z.literal(QaBugLinkKind.enum.planning),
    ...LinkBase,
    documentId: z.uuid(),
    itemKey: z.uuid(),
    /** 이동할 기획 문서 종류, 지워진 대상은 null */
    documentKind: PlanningKind.nullable(),
  }),
  z.object({
    kind: z.literal(QaBugLinkKind.enum.dev_doc),
    ...LinkBase,
    devDocId: z.uuid(),
  }),
  z.object({
    kind: z.literal(QaBugLinkKind.enum.branch),
    ...LinkBase,
    devBranchId: z.uuid(),
  }),
  z.object({
    kind: z.literal(QaBugLinkKind.enum.github_pr),
    ...LinkBase,
    url: z.string(),
  }),
]);
export type QaBugLink = z.infer<typeof QaBugLink>;

export const QaBugAttachment = z.object({
  id: z.uuid(),
  assetId: z.uuid(),
  fileName: z.string(),
});
export type QaBugAttachment = z.infer<typeof QaBugAttachment>;

export const QaBugReport = z.object({
  id: z.uuid(),
  seq: z.int().positive(),
  key: z.string(),
  kind: QaBugKind,
  title: z.string(),
  featureArea: z.string().nullable(),
  severity: QaBugSeverity.nullable(),
  environment: QaBugEnvironment.nullable(),
  ownerPart: QaBugOwnerPart.nullable(),
  status: QaBugStatus,
  reopened: z.boolean(),
  /** 긴급 표시, 심각도와 별개 */
  urgent: z.boolean(),
  qaCaseId: z.uuid().nullable(),
  qaCaseKey: z.string().nullable(),
  deviceInfo: z.string().nullable(),
  repro: QaBugRepro.nullable(),
  reproSteps: z.string().nullable(),
  expectedResult: z.string().nullable(),
  actualResult: z.string().nullable(),
  currentUi: z.string().nullable(),
  expectedAfter: z.string().nullable(),
  wantedChange: z.string().nullable(),
  requestReason: z.string().nullable(),
  keepImpact: z.string().nullable(),
  symptom: z.string().nullable(),
  impactScope: z.string().nullable(),
  followUp: z.string().nullable(),
  urgentAction: z.string().nullable(),
  rootAction: z.string().nullable(),
  links: z.array(QaBugLink),
  attachments: z.array(QaBugAttachment),
  createdBy: QaBugPerson,
  assignee: QaBugPerson.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type QaBugReport = z.infer<typeof QaBugReport>;

export const QaBugList = z.object({ items: z.array(QaBugReport) });
export type QaBugList = z.infer<typeof QaBugList>;

export function qaBugKey(seq: number): string {
  return `BUG-${seq}`;
}

/** 회차 이름, 개선 제안은 반영, 나머지는 해결 */
export function qaBugRoundLabel(kind: QaBugKind, round: number): string {
  return kind === QaBugKind.enum.improvement
    ? `${round}차 반영`
    : `${round}차 해결`;
}

export function qaBugTcNumber(index: number): string {
  return `TC-${String(index + 1).padStart(TC_NUMBER_WIDTH, TC_NUMBER_PAD)}`;
}

export function qaBugSubmitReady(input: {
  title: string;
  featureArea?: string | null;
  severity?: QaBugSeverity | null;
}): boolean {
  return (
    input.title.trim() !== '' &&
    (input.featureArea ?? '').trim() !== '' &&
    input.severity != null
  );
}
