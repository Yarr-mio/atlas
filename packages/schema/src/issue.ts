import { z } from 'zod';
import { PageQuery, pageOf } from './pagination.ts';
import { PROJECT_KEY_PATTERN, ProjectParam } from './project.ts';

/** 이슈 상태(I-3). 고정 6단계, 보드 열 순서와 같다. blocked는 상태와 별개 표시 */
export const IssueStatus = z.enum([
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'done',
  'canceled',
]);
export type IssueStatus = z.infer<typeof IssueStatus>;

/** 우선순위(H01). 화면 문구는 ISSUE_PRIORITY_LABEL */
export const IssuePriority = z.enum(['urgent', 'high', 'medium', 'low']);
export type IssuePriority = z.infer<typeof IssuePriority>;

export const ISSUE_PRIORITY_LABEL: Readonly<Record<IssuePriority, string>> = {
  urgent: '긴급',
  high: '높음',
  medium: '보통',
  low: '낮음',
};

export const ISSUE_STATUS_DEFAULT: IssueStatus = 'todo';
export const ISSUE_PRIORITY_DEFAULT: IssuePriority = 'medium';

/** 진행 기록 종류(I-2). 추가만 한다 */
export const StatusUpdateKind = z.enum([
  'start',
  'progress',
  'blocked',
  'handoff',
  'done',
  'system',
]);
export type StatusUpdateKind = z.infer<typeof StatusUpdateKind>;

/** 라벨 색은 디자인 시스템 Badge 색 이름(토큰) */
export const LabelColor = z.enum([
  'neutral',
  'info',
  'review',
  'success',
  'warning',
  'danger',
]);
export type LabelColor = z.infer<typeof LabelColor>;

export const ISSUE_TITLE_MAX = 200;
export const ISSUE_BODY_MAX = 50_000;
export const ISSUE_BLOCKED_REASON_MAX = 500;
export const LABEL_NAME_MAX = 40;

const KEY_SEPARATOR = '-';
const ISSUE_KEY_PATTERN = new RegExp(
  `^(?<projectKey>${PROJECT_KEY_PATTERN.source.slice(1, -1)})${KEY_SEPARATOR}(?<number>[1-9][0-9]*)$`,
);

/** 화면 · 주소 표기 `ATLAS-21`(I-6) */
export function issueKey(projectKey: string, number: number): string {
  return `${projectKey}${KEY_SEPARATOR}${number}`;
}

export interface ParsedIssueKey {
  projectKey: string;
  number: number;
}

/** `ATLAS-21` → { projectKey, number }. 형식이 틀리면 null */
export function parseIssueKey(key: string): ParsedIssueKey | null {
  const groups = ISSUE_KEY_PATTERN.exec(key.trim())?.groups;
  if (!groups) {
    return null;
  }
  const number = Number(groups['number']);
  return Number.isSafeInteger(number)
    ? { projectKey: groups['projectKey'] ?? '', number }
    : null;
}

export const IssueNumber = z.coerce.number().int().positive();

/** 이슈 하나는 번호로 가리킨다: `/issues/:number` */
export const IssueParam = ProjectParam.extend({ number: IssueNumber });
export type IssueParam = z.infer<typeof IssueParam>;

export const LabelParam = ProjectParam.extend({ labelId: z.uuid() });
export type LabelParam = z.infer<typeof LabelParam>;

export const IssuePerson = z.object({ userId: z.uuid(), name: z.string() });
export type IssuePerson = z.infer<typeof IssuePerson>;

export const Label = z.object({
  id: z.uuid(),
  name: z.string(),
  color: LabelColor,
});
export type Label = z.infer<typeof Label>;

export const LabelList = z.object({ items: z.array(Label) });
export type LabelList = z.infer<typeof LabelList>;

export const LabelName = z.string().trim().min(1).max(LABEL_NAME_MAX);

export const CreateLabelInput = z.object({
  name: LabelName,
  color: LabelColor.default('neutral'),
});
export type CreateLabelInput = z.infer<typeof CreateLabelInput>;

export const UpdateLabelInput = z
  .object({ name: LabelName.optional(), color: LabelColor.optional() })
  .refine((v) => v.name !== undefined || v.color !== undefined, {
    message: 'name · color 중 하나는 있어야 한다',
  });
export type UpdateLabelInput = z.infer<typeof UpdateLabelInput>;

/** 상위 이슈 줄(하위 이슈는 1단계까지). 상위가 휴지통에 있으면 null */
export const IssueRef = z.object({
  number: z.number().int().positive(),
  key: z.string(),
  title: z.string(),
});
export type IssueRef = z.infer<typeof IssueRef>;

/** 작업 점유(I-2): 잠금이 아니라 표시. 만료는 isClaimExpired */
export const IssueClaim = z.object({
  user: IssuePerson,
  viaGrantId: z.uuid().nullable(),
  expiresAt: z.iso.datetime(),
});
export type IssueClaim = z.infer<typeof IssueClaim>;

/** 마지막 진행 기록 한 줄(보드 카드 · 팀 현황) */
export const IssueLastUpdate = z.object({
  kind: StatusUpdateKind,
  summary: z.string(),
  createdAt: z.iso.datetime(),
  actor: IssuePerson.nullable(),
});
export type IssueLastUpdate = z.infer<typeof IssueLastUpdate>;

/** 보드 카드 · 목록 행 · 팀 현황이 함께 쓰는 이슈 요약 */
export const IssueSummary = z.object({
  id: z.uuid(),
  number: z.number().int().positive(),
  key: z.string(),
  title: z.string(),
  status: IssueStatus,
  blocked: z.boolean(),
  blockedReason: z.string().nullable(),
  priority: IssuePriority,
  /** 보드 열 안 순서(문자열 순위 값) */
  rank: z.string(),
  /** 낙관적 잠금(S-8). PATCH에 그대로 보낸다 */
  version: z.number().int().positive(),
  parent: IssueRef.nullable(),
  assignees: z.array(IssuePerson),
  labels: z.array(Label),
  claim: IssueClaim.nullable(),
  /** 멈춤: in_progress인데 24시간 진행 기록 없음(isIssueStale) */
  stale: z.boolean(),
  lastUpdate: IssueLastUpdate.nullable(),
  /** 상태가 마지막으로 바뀐 때(보드 숨김 판정) */
  statusChangedAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type IssueSummary = z.infer<typeof IssueSummary>;

/** 이슈 상세 = 요약 + 본문 · 하위 이슈 · 만든 사람 */
export const IssueDetail = IssueSummary.extend({
  bodyMd: z.string(),
  children: z.array(IssueRef.extend({ status: IssueStatus })),
  createdBy: IssuePerson,
  createdAt: z.iso.datetime(),
});
export type IssueDetail = z.infer<typeof IssueDetail>;

/** 목록 정렬(보드는 rank 고정) */
export const IssueSort = z.enum(['updated', 'created', 'priority', 'number']);
export type IssueSort = z.infer<typeof IssueSort>;

export const ISSUE_ASSIGNEE_ME = 'me';

/** 쉼표로 여러 값을 받는 쿼리 칸 */
const csvOf = <T extends z.ZodType<unknown, string>>(item: T) =>
  z
    .string()
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(item));

const FLAG_TRUE = 'true';
const QueryFlag = z
  .enum([FLAG_TRUE, 'false'])
  .transform((value) => value === FLAG_TRUE);

/** `GET /issues`: 필터 · 정렬 · 커서. status · label은 쉼표로 여러 개 */
export const IssueListQuery = PageQuery.extend({
  status: csvOf(IssueStatus).optional(),
  /** `me` 또는 user id */
  assignee: z.union([z.literal(ISSUE_ASSIGNEE_ME), z.uuid()]).optional(),
  label: csvOf(z.uuid()).optional(),
  blocked: QueryFlag.optional(),
  stale: QueryFlag.optional(),
  parent: IssueNumber.optional(),
  /** 상위가 없는 이슈만(상위 이슈 후보). 상위가 휴지통에 있는 하위 이슈도 뺀다(#307 리뷰) */
  topLevel: QueryFlag.optional(),
  q: z.string().trim().min(1).max(ISSUE_TITLE_MAX).optional(),
  sort: IssueSort.default('updated'),
});
export type IssueListQuery = z.infer<typeof IssueListQuery>;

export const IssueList = pageOf(IssueSummary);
export type IssueList = z.infer<typeof IssueList>;

/** `GET /issues/board`: 상태 열마다 rank 순. done · canceled는 14일 지난 것을 뺀다 */
export const IssueBoard = z.object({
  columns: z.array(
    z.object({ status: IssueStatus, issues: z.array(IssueSummary) }),
  ),
});
export type IssueBoard = z.infer<typeof IssueBoard>;

export const IssueTitle = z.string().trim().min(1).max(ISSUE_TITLE_MAX);
const IssueBody = z.string().max(ISSUE_BODY_MAX);
const BlockedReason = z.string().trim().max(ISSUE_BLOCKED_REASON_MAX);

/** H01 새 이슈. 담당은 팀원만, 상위 이슈는 번호로(하위의 하위는 거부) */
export const CreateIssueInput = z.object({
  title: IssueTitle,
  bodyMd: IssueBody.default(''),
  status: IssueStatus.default(ISSUE_STATUS_DEFAULT),
  priority: IssuePriority.default(ISSUE_PRIORITY_DEFAULT),
  assigneeIds: z.array(z.uuid()).default([]),
  labelIds: z.array(z.uuid()).default([]),
  parentNumber: IssueNumber.nullable().optional(),
});
export type CreateIssueInput = z.input<typeof CreateIssueInput>;

const VERSION_FIELD = 'version';

/** `PATCH /issues/:number`: version이 다르면 409 issue.version_conflict + current(IssueDetail) */
export const UpdateIssueInput = z
  .object({
    version: z.number().int().positive(),
    title: IssueTitle.optional(),
    bodyMd: IssueBody.optional(),
    status: IssueStatus.optional(),
    priority: IssuePriority.optional(),
    blocked: z.boolean().optional(),
    blockedReason: BlockedReason.nullable().optional(),
    assigneeIds: z.array(z.uuid()).optional(),
    labelIds: z.array(z.uuid()).optional(),
    parentNumber: IssueNumber.nullable().optional(),
  })
  .refine((v) => Object.keys(v).some((key) => key !== VERSION_FIELD), {
    message: '바꿀 칸이 하나는 있어야 한다',
  });
export type UpdateIssueInput = z.infer<typeof UpdateIssueInput>;

/**
 * `POST /issues/:number/move`: 보드에서 옮기기. 옮긴 카드 하나의 status · rank만 바꾼다.
 * after = 위에 오는 카드 번호, before = 아래에 오는 카드 번호(그 열의 이슈). 둘 다 null이면 열 맨 아래
 */
export const MoveIssueInput = z.object({
  status: IssueStatus,
  afterNumber: IssueNumber.nullable().default(null),
  beforeNumber: IssueNumber.nullable().default(null),
});
export type MoveIssueInput = z.input<typeof MoveIssueInput>;
