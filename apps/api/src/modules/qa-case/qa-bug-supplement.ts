import {
  type CreateQaBugInput,
  QaBugActivityType,
  type QaBugChange,
  QaBugChangeField,
  QaBugIntent,
  QaBugKind,
  QaBugStatus,
  qaBugSupplemented,
  type SupplementQaBugInput,
} from '@polaris/schema';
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
  supplementMissing,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { notifyQaBug, QA_BUG_INBOX } from '@/modules/qa-case/qa-bug-inbox.ts';
import { resolveBugLinks } from '@/modules/qa-case/qa-bug-links.ts';
import {
  assertAssets,
  assertSubmitReady,
  commonFields,
  kindFields,
  replaceAttachments,
  replaceLinks,
  type WriteTx,
} from '@/modules/qa-case/qa-bug-write.ts';

const SUPPLEMENT_FROM = [QaBugStatus.enum.needs_repro];

/** 본문 칸은 작성과 같은 규칙, 긴급 조치와 근본 조치는 담당 개발자 기록 유지 */
function writeInput(
  input: SupplementQaBugInput,
  current: QaBugDetailRow,
): CreateQaBugInput {
  const intent = QaBugIntent.enum.submit;
  const urgent = input.urgent ?? current.urgent;
  return input.kind === QaBugKind.enum.incident
    ? {
        ...input,
        intent,
        urgent,
        urgentAction: current.urgentAction,
        rootAction: current.rootAction,
      }
    : { ...input, intent, urgent };
}

type FieldValues = Partial<Record<QaBugChangeField, string | null>>;

function changedFields(before: FieldValues, after: FieldValues): QaBugChange[] {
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
    symptom: row.symptom,
    impact_scope: row.impactScope,
    follow_up: row.followUp,
  };
}

function joined(names: readonly string[]): string | null {
  return names.length === 0 ? null : names.join(' · ');
}

/** 보고자의 재현 정보 보완, 상태 유지, 이전 값과 바뀐 값 기록 */
export async function supplementBug(
  tx: WriteTx,
  actor: FlowActor,
  bugId: string,
  input: SupplementQaBugInput,
): Promise<QaBugDetailRow> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertActor(actor.userId, current.createdBy);
  assertStatus(current.status, SUPPLEMENT_FROM);
  if (input.kind !== current.kind) {
    throw kindFixed();
  }
  const next = writeInput(input, current);
  assertSubmitReady(next);
  const values = { ...commonFields(next), ...kindFields(next) };
  const changes = [
    ...changedFields(bodyValues(current), bodyValues(values)),
    ...(await replaceFiles(tx, actor, current, input)),
  ];
  if (changes.length === 0) {
    return current;
  }
  await tx.qaBugReport.update({ where: { id: current.id }, data: values });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    body: '재현 정보를 보완했습니다',
    detail: { type: QaBugActivityType.Supplement, changes },
  });
  return reload(tx, current.id);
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
  assertStatus(current.status, SUPPLEMENT_FROM);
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
