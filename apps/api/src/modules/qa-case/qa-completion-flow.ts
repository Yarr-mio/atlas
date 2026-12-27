import { HttpStatus } from '@nestjs/common';
import {
  ErrorCode,
  QaCaseActivityType,
  QaCaseStatus,
  qaCompletionMet,
  qaCompletionRequestable,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { assignerCandidates } from '@/modules/qa-case/qa-bug-flow.ts';
import {
  notifyQaCompletion,
  notifyQaReturned,
  resolveQaCompletion,
  resolveQaReturned,
} from '@/modules/qa-case/qa-case-inbox.ts';
import {
  type CompletionTx,
  lastRequesterId,
  readConditions,
} from '@/modules/qa-case/qa-completion-view.ts';

const QA_CASE_NOT_FOUND = 'QA 건을 찾을 수 없습니다.';
const REQUEST_FORBIDDEN = '담당자만 완료를 요청할 수 있습니다.';
const STATUS_CONFLICT = 'QA 건 상태가 이미 바뀌었습니다.';
const MEMO_REQUIRED = '완료 조건을 채우지 못해 남은 문제를 적어야 합니다.';

export interface CompletionActor {
  workspaceId: string;
  projectId: string;
  userId: string;
}

function statusConflict(): AppError {
  return new AppError(
    ErrorCode.QaCompletionConflict,
    HttpStatus.CONFLICT,
    STATUS_CONFLICT,
  );
}

async function loadCase(
  tx: CompletionTx,
  projectId: string,
  qaCaseId: string,
): Promise<{ status: QaCaseStatus; assignees: { userId: string }[] }> {
  const row = await tx.qaCase.findFirst({
    where: { id: qaCaseId, projectId },
    select: { status: true, assignees: { select: { userId: true } } },
  });
  if (!row) {
    throw notFoundError(QA_CASE_NOT_FOUND);
  }
  return row;
}

/** 상태 변경과 기록 저장 */
async function moveTo(
  tx: CompletionTx,
  actor: CompletionActor,
  change: {
    qaCaseId: string;
    status: QaCaseStatus;
    type: QaCaseActivityType;
    memo?: string;
  },
): Promise<void> {
  await tx.qaCase.update({
    where: { id: change.qaCaseId },
    data: { status: change.status },
  });
  await tx.qaCaseActivity.create({
    data: {
      workspaceId: actor.workspaceId,
      qaCaseId: change.qaCaseId,
      type: change.type,
      actorId: actor.userId,
      memo: change.memo || null,
    },
  });
}

/** 담당자의 완료 요청, 조건을 채우지 못하면 메모 필수, 받은함이 바뀐 사람 반환 */
export async function requestCompletion(
  tx: CompletionTx,
  actor: CompletionActor,
  input: { qaCaseId: string; memo: string },
): Promise<string[]> {
  const { qaCaseId, memo } = input;
  const current = await loadCase(tx, actor.projectId, qaCaseId);
  if (!current.assignees.some(({ userId }) => userId === actor.userId)) {
    throw new AppError(
      ErrorCode.QaCompletionForbidden,
      HttpStatus.FORBIDDEN,
      REQUEST_FORBIDDEN,
    );
  }
  if (!qaCompletionRequestable(current.status)) {
    throw statusConflict();
  }
  if (memo === '' && !qaCompletionMet(await readConditions(tx, qaCaseId))) {
    throw new AppError(
      ErrorCode.QaCompletionMemoRequired,
      HttpStatus.BAD_REQUEST,
      MEMO_REQUIRED,
    );
  }
  await moveTo(tx, actor, {
    qaCaseId,
    status: QaCaseStatus.enum.awaiting_confirmation,
    type: QaCaseActivityType.enum.completion_requested,
    memo,
  });
  const resolved = await resolveQaReturned(tx, qaCaseId);
  const notified = await notifyQaCompletion(tx, {
    workspaceId: actor.workspaceId,
    qaCaseId,
    actorId: actor.userId,
    candidateIds: await assignerCandidates(tx, qaCaseId, actor.userId),
  });
  return [...resolved, ...notified];
}

async function requireWaiting(
  tx: CompletionTx,
  projectId: string,
  qaCaseId: string,
): Promise<void> {
  const { status } = await loadCase(tx, projectId, qaCaseId);
  if (status !== QaCaseStatus.enum.awaiting_confirmation) {
    throw statusConflict();
  }
}

/** 확인 대기를 완료로 넘기고 완료 확인 알림 해결, 받은함이 바뀐 사람 반환 */
export async function confirmCompletion(
  tx: CompletionTx,
  actor: CompletionActor,
  qaCaseId: string,
): Promise<string[]> {
  await requireWaiting(tx, actor.projectId, qaCaseId);
  await moveTo(tx, actor, {
    qaCaseId,
    status: QaCaseStatus.enum.done,
    type: QaCaseActivityType.enum.completion_confirmed,
  });
  return resolveQaCompletion(tx, qaCaseId);
}

/** 확인 대기를 2차 테스트로 되돌리고 요청한 담당자에게 알림, 받은함이 바뀐 사람 반환 */
export async function returnCompletion(
  tx: CompletionTx,
  actor: CompletionActor,
  input: { qaCaseId: string; memo: string },
): Promise<string[]> {
  const { qaCaseId, memo } = input;
  await requireWaiting(tx, actor.projectId, qaCaseId);
  await moveTo(tx, actor, {
    qaCaseId,
    status: QaCaseStatus.enum.second_test,
    type: QaCaseActivityType.enum.completion_returned,
    memo,
  });
  const resolved = await resolveQaCompletion(tx, qaCaseId);
  const requesterId = await lastRequesterId(tx, qaCaseId);
  if (requesterId === undefined) {
    return resolved;
  }
  const notified = await notifyQaReturned(tx, {
    workspaceId: actor.workspaceId,
    qaCaseId,
    actorId: actor.userId,
    requesterId,
  });
  return [...resolved, ...notified];
}
