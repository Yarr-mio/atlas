import { QaBugStatus, type QaBugStatus as Status } from '@polaris/schema';

export const QA_BUG_WORK = {
  none: 'none',
  assigneeWait: 'assignee_wait',
  assigneeRepro: 'assignee_repro',
  assigneeFixing: 'assignee_fixing',
  reverify: 'reverify',
} as const;

export type QaBugWork = (typeof QA_BUG_WORK)[keyof typeof QA_BUG_WORK];

/** 상태와 사람으로 오른쪽 작업 영역을 고름 */
export function bugWorkKind(input: {
  status: Status;
  userId: string;
  assigneeId: string | null;
  reporterId: string;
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
    input.userId === input.reporterId &&
    input.status === QaBugStatus.enum.awaiting_reverify
  ) {
    return QA_BUG_WORK.reverify;
  }
  return QA_BUG_WORK.none;
}
