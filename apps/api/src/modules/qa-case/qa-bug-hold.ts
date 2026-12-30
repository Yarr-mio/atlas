import {
  type HoldQaBugInput,
  QA_BUG_HOLD_REASON_LABEL,
  QaBugStatus,
} from '@polaris/schema';
import { writeBugActivity } from '@/modules/qa-case/qa-bug-activity.ts';
import type { QaBugDetailRow } from '@/modules/qa-case/qa-bug-detail-view.ts';
import {
  type FlowActor,
  type FlowTx,
  loadOpen,
  notifyNeedsAssign,
  reload,
} from '@/modules/qa-case/qa-bug-flow.ts';
import {
  assertAssigner,
  assertStatus,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { notifyQaBug, QA_BUG_INBOX } from '@/modules/qa-case/qa-bug-inbox.ts';

/** 작성 중은 조회에서 제외 */
const HOLD_FROM = [
  QaBugStatus.enum.needs_repro,
  QaBugStatus.enum.awaiting_fix,
  QaBugStatus.enum.fixing,
  QaBugStatus.enum.awaiting_reverify,
  QaBugStatus.enum.done,
];

/** 보류, 지정 전이면 팀원 누구나, 보고자 알림, 사유와 메모는 활동 기록에 저장 */
export async function holdBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: HoldQaBugInput,
): Promise<{ row: QaBugDetailRow; recipients: string[] }> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertAssigner(actor.userId, current.assigner?.id ?? null);
  assertStatus(current.status, HOLD_FROM);
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: { status: QaBugStatus.enum.on_hold },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: actor.via ?? null,
    body: `보류 · ${QA_BUG_HOLD_REASON_LABEL[input.reason]} · ${input.memo}`,
  });
  const recipients = await notifyQaBug(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    candidateIds: [current.createdBy],
    kind: QA_BUG_INBOX.onHold,
  });
  return { row: await reload(tx, current.id), recipients };
}

/** 보류 재오픈, 수정 대기 전환, 담당이 있으면 재오픈 알림, 없으면 할당 필요 알림 */
export async function reopenBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
): Promise<{ row: QaBugDetailRow; recipients: string[] }> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertAssigner(actor.userId, current.assigner?.id ?? null);
  assertStatus(current.status, [QaBugStatus.enum.on_hold]);
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: { status: QaBugStatus.enum.awaiting_fix, reopened: true },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: actor.via ?? null,
    body: '보류한 리포트를 다시 열었습니다',
  });
  const recipients = current.assigneeId
    ? await notifyQaBug(tx, {
        workspaceId: actor.workspaceId,
        bugReportId: current.id,
        actorId: actor.userId,
        candidateIds: [current.assigneeId],
        kind: QA_BUG_INBOX.reopened,
      })
    : await notifyNeedsAssign(tx, actor, {
        id: current.id,
        assigneeId: null,
        qaCaseId: current.qaCaseId,
      });
  return { row: await reload(tx, current.id), recipients };
}
