import {
  type CreateQaBugInput,
  type PatchQaBugInput,
  QA_BUG_ASSIGNABLE,
  QaBugActivityType,
  type QaBugChange,
  QaBugChangeField,
  QaBugIntent,
  QaBugStatus,
  qaBugSupplemented,
  type SupplementQaBugInput,
} from '@polaris/schema';
import { lockQaBugReport } from '@/infra/prisma/index.ts';
import { writeBugActivity } from '@/modules/qa-case/qa-bug-activity.ts';
import {
  detailOf,
  type QaBugDetailRow,
} from '@/modules/qa-case/qa-bug-detail-view.ts';
import {
  type FlowActor,
  loadOpen,
  notifyNeedsAssign,
  reload,
} from '@/modules/qa-case/qa-bug-flow.ts';
import {
  assertActor,
  assertStatus,
  kindFixed,
  statusConflict,
  supplementMissing,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { notifyQaBug, QA_BUG_INBOX } from '@/modules/qa-case/qa-bug-inbox.ts';
import { resolveBugLinks } from '@/modules/qa-case/qa-bug-links.ts';
import { patchedBody } from '@/modules/qa-case/qa-bug-patch.ts';
import {
  assertAssets,
  assertSubmitReady,
  commonFields,
  kindFields,
  replaceAttachments,
  replaceLinks,
  type WriteTx,
} from '@/modules/qa-case/qa-bug-write.ts';

const RESUBMIT_FROM = [QaBugStatus.enum.needs_repro];
const REPRO_BODY = '재현 정보를 보완했습니다';
const EDIT_BODY = '리포트 본문을 고쳤습니다';

/** 본문 칸은 작성과 같은 규칙, 심각도와 긴급 표시는 빠지면 저장된 값 유지 */
function writeInput(
  input: SupplementQaBugInput,
  current: QaBugDetailRow,
): CreateQaBugInput {
  return {
    ...input,
    intent: QaBugIntent.enum.submit,
    severity: input.severity === undefined ? current.severity : input.severity,
    urgent: input.urgent ?? current.urgent,
  };
}

type FieldValues = Partial<Record<QaBugChangeField, string | null>>;

/** 보낸 칸 중 값이 달라진 칸 */
export function changedFields(
  before: FieldValues,
  after: FieldValues,
): QaBugChange[] {
  return QaBugChangeField.options.flatMap((field) => {
    const next = after[field];
    const prev = before[field] ?? null;
    return next === undefined || next === prev
      ? []
      : [{ field, before: prev, after: next }];
  });
}

type BodyValues = ReturnType<typeof commonFields> &
  ReturnType<typeof kindFields>;

const URGENT = 'urgent';

/** 저장 칸을 기록의 칸 이름으로 바꿈 */
function bodyValues(row: BodyValues): FieldValues {
  return {
    title: row.title,
    feature_area: row.featureArea,
    severity: row.severity,
    urgent: row.urgent ? URGENT : null,
    environment: row.environment,
    owner_part: row.ownerPart,
    device_info: row.deviceInfo,
    repro: row.repro,
    repro_steps: row.reproSteps,
    expected_result: row.expectedResult,
    actual_result: row.actualResult,
    current_ui: row.currentUi,
    expected_after: row.expectedAfter,
    wanted_change: row.wantedChange,
    request_reason: row.requestReason,
    keep_impact: row.keepImpact,
  };
}

function joined(names: readonly string[]): string | null {
  return names.length === 0 ? null : names.join(' · ');
}

interface SupplementWritten {
  row: QaBugDetailRow;
  recipients: string[];
}

/** 읽은 뒤 바뀌지 않은 리포트만 잠금, 교착을 막도록 연결과 첨부보다 먼저 잠금 */
async function lockUnchanged(
  tx: WriteTx,
  actor: FlowActor,
  read: QaBugDetailRow,
): Promise<void> {
  await lockQaBugReport(tx, actor.workspaceId, read.id);
  const { updatedAt } = await tx.qaBugReport.findFirstOrThrow({
    where: { id: read.id },
    select: { updatedAt: true },
  });
  if (updatedAt.getTime() !== read.updatedAt.getTime()) {
    throw statusConflict();
  }
}

/** 보고자의 제목과 본문 수정, 상태 유지, 이전 값과 바뀐 값 기록, 재현 필요면 재현 정보 보완 */
export async function supplementBug(
  tx: WriteTx,
  actor: FlowActor,
  bugId: string,
  inputOf: (current: QaBugDetailRow) => SupplementQaBugInput,
): Promise<SupplementWritten> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertActor(actor.userId, current.createdBy);
  assertStatus(current.status, QA_BUG_ASSIGNABLE);
  const input = inputOf(current);
  if (input.kind !== current.kind) {
    throw kindFixed();
  }
  const next = writeInput(input, current);
  assertSubmitReady(next);
  await lockUnchanged(tx, actor, current);
  const values = {
    ...commonFields(next, current.ownerPart),
    ...kindFields(next),
  };
  const changes = [
    ...changedFields(bodyValues(current), bodyValues(values)),
    ...(await replaceFiles(tx, actor, current, input)),
  ];
  if (changes.length === 0) {
    return { row: current, recipients: [] };
  }
  await tx.qaBugReport.update({ where: { id: current.id }, data: values });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: actor.via ?? null,
    ...editRecord(current.status, changes),
  });
  const recipients = await notifyEdited(tx, actor, current);
  return { row: await reload(tx, current.id), recipients };
}

/** 보낸 칸만 바꾸는 본문 수정, 나머지 칸을 최신 값으로 채우도록 잠근 뒤 조회 */
export async function patchBug(
  tx: WriteTx,
  actor: FlowActor,
  bugId: string,
  patch: PatchQaBugInput,
): Promise<SupplementWritten> {
  await lockQaBugReport(tx, actor.workspaceId, bugId);
  return supplementBug(tx, actor, bugId, (current) =>
    patchedBody(current, patch),
  );
}

function editRecord(status: QaBugStatus, changes: QaBugChange[]) {
  return status === QaBugStatus.enum.needs_repro
    ? {
        body: REPRO_BODY,
        detail: { type: QaBugActivityType.Supplement, changes },
      }
    : { body: EDIT_BODY, detail: { type: QaBugActivityType.Edit, changes } };
}

/** 담당 개발자에게 보내는 본문 수정 알림, 재현 필요는 다시 올릴 때 알리므로 제외 */
async function notifyEdited(
  tx: WriteTx,
  actor: FlowActor,
  { id, status, assigneeId }: QaBugDetailRow,
): Promise<string[]> {
  if (assigneeId === null || status === QaBugStatus.enum.needs_repro) {
    return [];
  }
  return notifyQaBug(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: id,
    actorId: actor.userId,
    candidateIds: [assigneeId],
    kind: QA_BUG_INBOX.edited,
  });
}

/** 보낸 연결과 첨부만 바꾸고 바뀐 이름 반환 */
async function replaceFiles(
  tx: WriteTx,
  actor: FlowActor,
  current: QaBugDetailRow,
  input: SupplementQaBugInput,
): Promise<QaBugChange[]> {
  const after: FieldValues = {};
  if (input.links) {
    const links = await resolveBugLinks(tx, actor.projectId, input.links);
    await replaceLinks(tx, actor.workspaceId, current.id, links);
    after.links = joined(links.map(({ label }) => label));
  }
  if (input.attachments) {
    await assertAssets(tx, actor.projectId, input.attachments);
    await replaceAttachments(
      tx,
      actor.workspaceId,
      current.id,
      input.attachments,
    );
    after.attachments = joined(
      input.attachments.map(({ fileName }) => fileName),
    );
  }
  return changedFields(
    {
      links: joined(current.links.map(({ label }) => label)),
      attachments: joined(current.attachments.map(({ fileName }) => fileName)),
    },
    after,
  );
}

/** 보완한 리포트 재제출, 수정 대기 전환, 담당이 없으면 할당 필요 알림 */
export async function resubmitBug(
  tx: WriteTx,
  actor: FlowActor,
  bugId: string,
): Promise<{ row: QaBugDetailRow; recipients: string[] }> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertActor(actor.userId, current.createdBy);
  assertStatus(current.status, RESUBMIT_FROM);
  const activities = current.activities.map((item) => ({
    actor: { userId: item.actor.id },
    detail: detailOf(item.detail),
  }));
  if (!qaBugSupplemented(activities, current.createdBy)) {
    throw supplementMissing();
  }
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: { status: QaBugStatus.enum.awaiting_fix },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: actor.via ?? null,
    body: '보완한 리포트를 다시 올렸습니다',
    detail: { type: QaBugActivityType.Resubmit },
  });
  const recipients = current.assigneeId
    ? await notifyQaBug(tx, {
        workspaceId: actor.workspaceId,
        bugReportId: current.id,
        actorId: actor.userId,
        candidateIds: [current.assigneeId],
        kind: QA_BUG_INBOX.reproSupplied,
      })
    : await notifyNeedsAssign(tx, actor, current);
  return { row: await reload(tx, current.id), recipients };
}
