import {
  QA_BUG_ASSIGNABLE,
  QaBugKind,
  QaBugStatus,
  type QaBugStatus as Status,
} from '@polaris/schema';

/** 장애 종류는 장애 리포트로 분리되어 보기만 가능 */
export function bugReadOnly({ kind }: { kind: QaBugKind }): boolean {
  return kind === QaBugKind.enum.incident;
}

export const QA_BUG_WORK = {
  none: 'none',
  assigneeWait: 'assignee_wait',
  assigneeRepro: 'assignee_repro',
  assigneeFixing: 'assignee_fixing',
  reverify: 'reverify',
} as const;

export type QaBugWork = (typeof QA_BUG_WORK)[keyof typeof QA_BUG_WORK];

/** 상태와 사람으로 오른쪽 작업 영역을 고름, 2차 테스트는 요청 대상이 아닌 담당 개발자만 제외 */
export function bugWorkKind(input: {
  status: Status;
  userId: string;
  assigneeId: string | null;
  reporterId: string;
  /** 2차 테스트 요청 대상, 없으면 보고한 사람 */
  verifierId?: string;
}): QaBugWork {
  if (input.userId === input.assigneeId) {
    if (input.status === QaBugStatus.enum.awaiting_fix) {
      return QA_BUG_WORK.assigneeWait;
    }
    if (input.status === QaBugStatus.enum.needs_repro) {
      return QA_BUG_WORK.assigneeRepro;
    }
    if (input.status === QaBugStatus.enum.fixing) {
      return QA_BUG_WORK.assigneeFixing;
    }
  }
  if (
    input.status === QaBugStatus.enum.awaiting_reverify &&
    (input.userId !== input.assigneeId ||
      input.userId === (input.verifierId ?? input.reporterId))
  ) {
    return QA_BUG_WORK.reverify;
  }
  return QA_BUG_WORK.none;
}

/** 이어서 작성할 수 있는 초안, 쓴 사람 전용이고 장애 종류는 제외 */
export function bugDraftEditable(input: {
  kind: QaBugKind;
  status: Status;
  userId: string | undefined;
  reporterId: string;
}): boolean {
  return (
    !bugReadOnly(input) &&
    input.status === QaBugStatus.enum.drafting &&
    input.userId === input.reporterId
  );
}

/** 재현 필요 리포트의 보완 영역, 보고한 사람 전용 */
export function bugSupplementable(input: {
  status: Status;
  userId: string;
  reporterId: string;
}): boolean {
  return (
    input.status === QaBugStatus.enum.needs_repro &&
    input.userId === input.reporterId
  );
}

/** 제목 옆 본문 고치기, 보고한 사람 전용, 재현 필요는 보완 영역의 버튼 사용 */
export function bugBodyEditable(input: {
  kind: QaBugKind;
  status: Status;
  userId: string;
  reporterId: string;
}): boolean {
  return (
    !bugReadOnly(input) &&
    bugAssignable(input.status) &&
    input.status !== QaBugStatus.enum.needs_repro &&
    input.userId === input.reporterId
  );
}

export const QA_BUG_HOLD = {
  none: 'none',
  hold: 'hold',
  reopen: 'reopen',
} as const;

export type QaBugHold = (typeof QA_BUG_HOLD)[keyof typeof QA_BUG_HOLD];

/** 담당을 지정하거나 바꿀 수 있는 상태 */
export function bugAssignable(status: Status): boolean {
  return QA_BUG_ASSIGNABLE.includes(status);
}

/** 팀원 누구나 심각도와 담당 파트를 고칠 수 있는 리포트 */
export function bugTriageable(input: {
  kind: QaBugKind;
  status: Status;
}): boolean {
  return !bugReadOnly(input) && bugAssignable(input.status);
}

/** 담당이 있을 때 팀원 누구나 볼 수 있는 담당 바꾸기 */
export function bugReassignable(input: {
  status: Status;
  assigneeId: string | null;
}): boolean {
  return input.assigneeId !== null && bugAssignable(input.status);
}

/** 지정한 사람에게만 보류 또는 재오픈 표시, 지정 전이면 팀원 누구나 */
export function bugHoldKind(input: {
  status: Status;
  userId: string;
  assignerId: string | null;
}): QaBugHold {
  const allowed =
    input.assignerId === null || input.userId === input.assignerId;
  if (!allowed || input.status === QaBugStatus.enum.drafting) {
    return QA_BUG_HOLD.none;
  }
  return input.status === QaBugStatus.enum.on_hold
    ? QA_BUG_HOLD.reopen
    : QA_BUG_HOLD.hold;
}
