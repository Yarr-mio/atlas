import {
  QA_BUG_ASSIGNABLE,
  QaBugActivityType,
  type QaBugChange,
  QaBugChangeField,
  QaBugKind,
  QaBugSeverity,
  type TriageQaBugInput,
} from '@polaris/schema';
import { writeBugActivity } from '@/modules/qa-case/qa-bug-activity.ts';
import type { QaBugDetailRow } from '@/modules/qa-case/qa-bug-detail-view.ts';
import {
  type FlowActor,
  type FlowTx,
  loadOpen,
  reload,
} from '@/modules/qa-case/qa-bug-flow.ts';
import {
  assertStatus,
  severityInvalid,
  statusConflict,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { changedFields } from '@/modules/qa-case/qa-bug-supplement.ts';

const SEVERITY_CHANGED = '심각도를 바꿨습니다';
const PART_CHANGED = '담당 파트를 바꿨습니다';
const BOTH_CHANGED = '심각도와 담당 파트를 바꿨습니다';

function recordBody(changes: readonly QaBugChange[]): string {
  if (changes.length > 1) {
    return BOTH_CHANGED;
  }
  return changes[0]?.field === QaBugChangeField.enum.severity
    ? SEVERITY_CHANGED
    : PART_CHANGED;
}

/** Improvement는 개선 제안 전용 */
function assertSeverity(kind: QaBugKind, severity: QaBugSeverity): void {
  if (
    (severity === QaBugSeverity.enum.improvement) !==
    (kind === QaBugKind.enum.improvement)
  ) {
    throw severityInvalid();
  }
}

/** 팀원 누구나 가능한 심각도와 담당 파트 수정, 보낸 칸만 바꾸고 이전 값과 바뀐 값 기록 */
export async function triageBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: TriageQaBugInput,
): Promise<QaBugDetailRow> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertStatus(current.status, QA_BUG_ASSIGNABLE);
  if (input.severity !== undefined) {
    assertSeverity(current.kind, input.severity);
  }
  const stored = { severity: current.severity, ownerPart: current.ownerPart };
  const next = {
    severity: input.severity ?? stored.severity,
    ownerPart:
      input.ownerPart === undefined ? stored.ownerPart : input.ownerPart,
  };
  const changes = changedFields(
    { severity: stored.severity, owner_part: stored.ownerPart },
    { severity: next.severity, owner_part: next.ownerPart },
  );
  if (changes.length === 0) {
    return current;
  }
  // 그 사이 값이나 상태가 바뀌었으면 갱신 0건
  const { count } = await tx.qaBugReport.updateMany({
    where: { id: current.id, status: current.status, ...stored },
    data: next,
  });
  if (count === 0) {
    throw statusConflict();
  }
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: actor.via ?? null,
    body: recordBody(changes),
    detail: { type: QaBugActivityType.Triage, changes },
  });
  return reload(tx, current.id);
}
