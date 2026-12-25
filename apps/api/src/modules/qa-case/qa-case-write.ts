import { HttpStatus } from '@nestjs/common';
import {
  type CreateQaCaseInput,
  ErrorCode,
  QA_CASE_COMPLETION_STATUSES,
  QaCaseStatus,
  type UpdateQaCaseInput,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import {
  replaceTargets,
  resolveTargetIds,
} from '@/modules/qa-case/qa-case-targets.ts';
import { parseDueOn } from '@/modules/qa-case/qa-case-view.ts';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

type QaWriteTx = Pick<
  TenantClient,
  'project' | 'qaCase' | 'qaCaseAssignee' | 'anchor' | 'qaCaseTarget'
>;

const PROJECT_NOT_FOUND = '프로젝트를 찾을 수 없습니다.';
const STATUS_NEEDS_COMPLETION =
  '확인 대기와 완료는 완료 요청과 확인으로만 바꿀 수 있습니다.';
const STATUS_FORBIDDEN = '진행 상태는 담당자와 지정자만 바꿀 수 있습니다.';

function statusForbidden(): AppError {
  return new AppError(
    ErrorCode.QaStatusForbidden,
    HttpStatus.FORBIDDEN,
    STATUS_FORBIDDEN,
  );
}

function statusNeedsCompletion(): AppError {
  return new AppError(
    ErrorCode.QaStatusNeedsCompletion,
    HttpStatus.CONFLICT,
    STATUS_NEEDS_COMPLETION,
  );
}

/** 확인 대기와 완료로 들어가거나 확인 대기에서 나가는 변경 */
function needsCompletion(from: QaCaseStatus, to: QaCaseStatus): boolean {
  return (
    from !== to &&
    (QA_CASE_COMPLETION_STATUSES.includes(to) ||
      from === QaCaseStatus.enum.awaiting_confirmation)
  );
}

function canChangeStatus(
  userId: string,
  createdBy: string,
  assigneeIds: readonly string[],
): boolean {
  return createdBy === userId || assigneeIds.includes(userId);
}

/** 상태 칸이 있으면 담당자와 지정자만 통과, 완료 절차의 상태는 직접 변경 불가 */
export function assertStatusChange(
  userId: string,
  current: {
    status: QaCaseStatus;
    createdBy: string;
    assignees: { userId: string }[];
  },
  input: UpdateQaCaseInput,
): void {
  if (input.status === undefined) {
    return;
  }
  const assigneeIds = current.assignees.map((row) => row.userId);
  if (!canChangeStatus(userId, current.createdBy, assigneeIds)) {
    throw statusForbidden();
  }
  if (needsCompletion(current.status, input.status)) {
    throw statusNeedsCompletion();
  }
}

/** QA 건과 담당자를 한 트랜잭션에서 만듦 */
export async function insertCase(
  tx: QaWriteTx,
  args: {
    actor: WorkspaceActor;
    projectId: string;
    userId: string;
    input: CreateQaCaseInput;
  },
) {
  const { actor, projectId, userId, input } = args;
  const [numbered] = await tx.project.updateManyAndReturn({
    where: { id: projectId, deletedAt: null },
    data: { qaSeq: { increment: 1 } },
  });
  if (!numbered) {
    throw notFoundError(PROJECT_NOT_FOUND);
  }
  const created = await tx.qaCase.create({
    data: {
      workspaceId: actor.workspaceId,
      projectId,
      seq: numbered.qaSeq,
      name: input.name,
      scale: input.scale ?? 'full',
      status: 'preparing',
      dueOn: parseDueOn(input.dueOn) ?? null,
      build: input.build ?? null,
      refs: input.refs ?? [],
      createdBy: userId,
    },
  });
  await tx.qaCaseAssignee.createMany({
    data: input.assigneeIds.map((assigneeId) => ({
      workspaceId: actor.workspaceId,
      qaCaseId: created.id,
      userId: assigneeId,
    })),
  });
  return created;
}

/** QA 건 칸, 담당, 테스트 대상을 수정함 */
export async function writeCase(
  tx: QaWriteTx,
  args: {
    workspaceId: string;
    projectId: string;
    qaCaseId: string;
    input: UpdateQaCaseInput;
  },
): Promise<void> {
  const { workspaceId, projectId, qaCaseId, input } = args;
  if (input.targets !== undefined) {
    const targetIds = await resolveTargetIds(tx, projectId, input.targets);
    await replaceTargets(tx, workspaceId, qaCaseId, targetIds);
  }
  await tx.qaCase.update({
    where: { id: qaCaseId },
    data: {
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.scale === undefined ? {} : { scale: input.scale }),
      ...(input.status === undefined ? {} : { status: input.status }),
      ...(input.dueOn === undefined
        ? {}
        : { dueOn: parseDueOn(input.dueOn) ?? null }),
      ...(input.build === undefined ? {} : { build: input.build }),
      ...(input.refs === undefined ? {} : { refs: input.refs }),
    },
  });
  if (input.assigneeIds !== undefined) {
    await tx.qaCaseAssignee.deleteMany({ where: { qaCaseId } });
    await tx.qaCaseAssignee.createMany({
      data: input.assigneeIds.map((assigneeId) => ({
        workspaceId,
        qaCaseId,
        userId: assigneeId,
      })),
    });
  }
}
