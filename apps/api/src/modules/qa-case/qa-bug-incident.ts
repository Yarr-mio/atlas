import {
  type FollowUpDocsQaBugInput,
  QaBugKind,
  QaBugLinkKind,
  QaBugStatus,
  type UrgentActionQaBugInput,
} from '@polaris/schema';
import { writeBugActivity } from '@/modules/qa-case/qa-bug-activity.ts';
import type { QaBugDetailRow } from '@/modules/qa-case/qa-bug-detail-view.ts';
import {
  type FlowActor,
  type FlowTx,
  loadOpen,
  reload,
  writeUrgentAction,
} from '@/modules/qa-case/qa-bug-flow.ts';
import {
  actionForbidden,
  assertActor,
  assertStatus,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { resolveBugLinks } from '@/modules/qa-case/qa-bug-links.ts';

const URGENT_FROM = [
  QaBugStatus.enum.awaiting_fix,
  QaBugStatus.enum.needs_repro,
  QaBugStatus.enum.fixing,
];

function assertIncident(row: QaBugDetailRow): void {
  if (row.kind !== QaBugKind.enum.incident) {
    throw actionForbidden();
  }
}

/** 긴급 조치 기록, 근본 조치 전까지 수정 중 */
export async function urgentActionBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: UrgentActionQaBugInput,
): Promise<QaBugDetailRow> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertIncident(current);
  assertActor(actor.userId, current.assigneeId);
  assertStatus(current.status, URGENT_FROM);
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: { urgentAction: input.action, status: QaBugStatus.enum.fixing },
  });
  await writeUrgentAction(tx, actor, {
    id: current.id,
    before: current.urgentAction,
    after: input.action,
  });
  return reload(tx, current.id);
}

/** 후속 절차 문서, 개발 문서 연결만 목록에 맞추고 나머지 연결 유지 */
export async function followUpDocsBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: FollowUpDocsQaBugInput,
): Promise<QaBugDetailRow> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertIncident(current);
  const wanted = [...new Set(input.devDocIds)];
  const linked = current.links.filter(
    (link) => link.kind === QaBugLinkKind.enum.dev_doc,
  );
  const removed = linked.filter(
    (link) => link.devDocId === null || !wanted.includes(link.devDocId),
  );
  const added = await resolveBugLinks(
    tx,
    actor.projectId,
    wanted
      .filter((id) => !linked.some((link) => link.devDocId === id))
      .map((devDocId) => ({ kind: QaBugLinkKind.enum.dev_doc, devDocId })),
  );
  if (removed.length === 0 && added.length === 0) {
    return current;
  }
  await tx.qaBugReportLink.deleteMany({
    where: { id: { in: removed.map((link) => link.id) } },
  });
  await tx.qaBugReportLink.createMany({
    data: added.map((link, index) => ({
      workspaceId: actor.workspaceId,
      bugReportId: current.id,
      pos: current.links.length + index,
      ...link,
    })),
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    body: followUpBody(added, removed),
  });
  return reload(tx, current.id);
}

function followUpBody(
  added: readonly { label: string }[],
  removed: readonly { label: string }[],
): string {
  const parts = [
    ...added.map(({ label }) => `${label} 연결`),
    ...removed.map(({ label }) => `${label} 연결 해제`),
  ];
  return ['후속 절차 문서를 바꿨습니다', ...parts].join(' · ');
}
