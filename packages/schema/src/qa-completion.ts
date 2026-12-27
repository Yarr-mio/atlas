import { z } from 'zod';
import { QaCasePerson, QaCaseStatus } from './qa.ts';
import { QaBugSeverity } from './qa-bug.ts';

export const QA_COMPLETION_MEMO_MAX = 2000;

/** 완료 요청과 확인으로만 들어가는 상태, 직접 변경 불가 */
export const QA_CASE_COMPLETION_STATUSES: readonly QaCaseStatus[] = [
  QaCaseStatus.enum.awaiting_confirmation,
  QaCaseStatus.enum.done,
];

/** 완료 조건에 들어가는 심각도 */
export const QA_COMPLETION_SEVERITIES: readonly QaBugSeverity[] = [
  QaBugSeverity.enum.critical,
  QaBugSeverity.enum.major,
];

/** 완료 요청을 할 수 있는 상태, 확인 대기와 완료 제외 */
export function qaCompletionRequestable(status: QaCaseStatus): boolean {
  return !QA_CASE_COMPLETION_STATUSES.includes(status);
}

/** 통과하지 못한 배포 차단 TC의 상태, 화면 문구 실패, 진행 중, 미실행 */
export const QaBlockerState = z.enum(['fail', 'in_progress', 'not_run']);
export type QaBlockerState = z.infer<typeof QaBlockerState>;

export const QaBlockerTc = z.object({
  key: z.string(),
  state: QaBlockerState,
});
export type QaBlockerTc = z.infer<typeof QaBlockerTc>;

/** 조건 1, 배포 차단 TC 모두 통과, 표시한 TC가 없으면 미충족 */
export const QaBlockerCondition = z.object({
  met: z.boolean(),
  passed: z.int().nonnegative(),
  total: z.int().nonnegative(),
  remaining: z.array(QaBlockerTc),
});
export type QaBlockerCondition = z.infer<typeof QaBlockerCondition>;

/** 조건 2, 열린 Critical, Major 리포트 없음 */
export const QaOpenBugCondition = z.object({
  met: z.boolean(),
  open: z.array(z.object({ key: z.string(), severity: QaBugSeverity })),
});
export type QaOpenBugCondition = z.infer<typeof QaOpenBugCondition>;

/** 1차는 2차 열을 뺀 모든 결과, 2차는 제목에 2차가 있는 결과 열 */
export const QaRound = z.enum(['first', 'second']);
export type QaRound = z.infer<typeof QaRound>;

/** 회차별 TC 수, 화면 문구 통과, 실패, 진행 중, 미실행 */
export const QaRoundCounts = z.object({
  pass: z.int().nonnegative(),
  fail: z.int().nonnegative(),
  inProgress: z.int().nonnegative(),
  notRun: z.int().nonnegative(),
});
export type QaRoundCounts = z.infer<typeof QaRoundCounts>;

export const QaRoundBug = z.object({
  key: z.string(),
  severity: QaBugSeverity.nullable(),
});
export type QaRoundBug = z.infer<typeof QaRoundBug>;

export const QaRoundResult = z.object({
  round: QaRound,
  counts: QaRoundCounts,
  /** 작성 중 제외, 번호 순 */
  bugs: z.array(QaRoundBug),
});
export type QaRoundResult = z.infer<typeof QaRoundResult>;

/** 화면 문구 완료 요청, 완료 확인, 되돌리기 */
export const QaCaseActivityType = z.enum([
  'completion_requested',
  'completion_confirmed',
  'completion_returned',
]);
export type QaCaseActivityType = z.infer<typeof QaCaseActivityType>;

export const QaCaseActivity = z.object({
  id: z.uuid(),
  type: QaCaseActivityType,
  actor: QaCasePerson,
  /** 완료 요청의 남은 문제, 되돌린 이유 */
  memo: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type QaCaseActivity = z.infer<typeof QaCaseActivity>;

export const QaCompletion = z.object({
  blockers: QaBlockerCondition,
  bugs: QaOpenBugCondition,
  /** 1차는 항상 있음, 2차는 2차 결과 열이 있을 때만 */
  rounds: z.array(QaRoundResult),
  /** 오래된 순 */
  activities: z.array(QaCaseActivity),
});
export type QaCompletion = z.infer<typeof QaCompletion>;

const CompletionMemo = z.string().trim().max(QA_COMPLETION_MEMO_MAX).optional();

export const RequestQaCompletionInput = z.object({ memo: CompletionMemo });
export type RequestQaCompletionInput = z.infer<typeof RequestQaCompletionInput>;

/** 되돌린 이유는 선택 */
export const ReturnQaCompletionInput = z.object({ memo: CompletionMemo });
export type ReturnQaCompletionInput = z.infer<typeof ReturnQaCompletionInput>;

/** 두 조건 모두 충족 */
export function qaCompletionMet(
  completion: Pick<QaCompletion, 'blockers' | 'bugs'>,
): boolean {
  return completion.blockers.met && completion.bugs.met;
}
