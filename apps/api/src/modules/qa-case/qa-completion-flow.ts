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
  resolveQaCompletion,
} from '@/modules/qa-case/qa-case-inbox.ts';
import {
  type CompletionTx,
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
    memo?: string | null;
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
      memo: change.memo ?? null,
    },
  });
}

/** 담당자의 완료 요청, 조건을 채우지 못하면 메모 필수, 알림 받은 사람 반환 */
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
    memo: memo === '' ? null : memo,
  });
  return notifyQaCompletion(tx, {
    workspaceId: actor.workspaceId,
    qaCaseId,
    actorId: actor.userId,
    candidateIds: await assignerCandidates(tx, qaCaseId, actor.userId),
  });
}

/** 확인 대기를 완료 또는 2차 테스트로 넘기고 완료 확인 알림 해결, 해결된 사람 반환 */
export async function settleCompletion(
  tx: CompletionTx,
  actor: CompletionActor,
  input: { qaCaseId: string; confirmed: boolean },
): Promise<string[]> {
  const { qaCaseId, confirmed } = input;
  const current = await loadCase(tx, actor.projectId, qaCaseId);
  if (current.status !== QaCaseStatus.enum.awaiting_confirmation) {
    throw statusConflict();
  }
  await moveTo(tx, actor, {
    qaCaseId,
    status: confirmed ? QaCaseStatus.enum.done : QaCaseStatus.enum.second_test,
    type: confirmed
      ? QaCaseActivityType.enum.completion_confirmed
      : QaCaseActivityType.enum.completion_returned,
  });
  return resolveQaCompletion(tx, qaCaseId);
}
