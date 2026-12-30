import {
  type PatchQaBugInput,
  QaBugIntent,
  QaBugKind,
  QaBugStatus,
  type UpdateQaBugInput,
} from '@polaris/schema';
import { lockQaBugReport } from '@/infra/prisma/index.ts';
import { afterSubmit, type FlowActor } from '@/modules/qa-case/qa-bug-flow.ts';
import {
  assertInputKind,
  assertWritableKind,
  bugNotFound,
  draftForbidden,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { patchedBody } from '@/modules/qa-case/qa-bug-patch.ts';
import { BUG_INCLUDE } from '@/modules/qa-case/qa-bug-view.ts';
import {
  assertSubmitReady,
  assigneeFields,
  commonFields,
  kindFields,
  prepareWrite,
  replaceAttachments,
  replaceLinks,
  writeStatus,
  type WriteTx,
} from '@/modules/qa-case/qa-bug-write.ts';

export type DraftWritten = Awaited<ReturnType<typeof saveDraft>>;
type DraftRow = Awaited<ReturnType<typeof loadDraft>>;

/** 작성자가 고칠 수 있는 초안, 겹친 저장과 올리기가 서로를 되돌리지 않게 잠근 뒤 조회 */
async function loadDraft(tx: WriteTx, actor: FlowActor, bugId: string) {
  await lockQaBugReport(tx, actor.workspaceId, bugId);
  const current = await tx.qaBugReport.findFirst({
    where: { id: bugId, projectId: actor.projectId },
  });
  if (!current || current.status !== QaBugStatus.enum.drafting) {
    throw bugNotFound();
  }
  if (current.createdBy !== actor.userId) {
    throw draftForbidden();
  }
  assertWritableKind(current.kind);
  return current;
}

/** 입력에 없는 연결과 첨부를 유지하는 초안 저장 */
async function saveDraft(
  tx: WriteTx,
  actor: FlowActor,
  current: DraftRow,
  input: UpdateQaBugInput,
) {
  const prepared = await prepareWrite(tx, actor.projectId, input);
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: {
      ...commonFields(input, current.ownerPart),
      status: writeStatus(input),
      qaCaseId: input.qaCaseId ?? null,
      qaCaseSeq: prepared.seq,
      ...assigneeFields(input, actor.userId, current.assigneeId),
      ...kindFields(input),
    },
  });
  if (input.links) {
    await replaceLinks(tx, actor.workspaceId, current.id, prepared.links);
  }
  if (input.attachments) {
    await replaceAttachments(
      tx,
      actor.workspaceId,
      current.id,
      input.attachments,
    );
  }
  const row = await tx.qaBugReport.findFirstOrThrow({
    where: { id: current.id },
    include: BUG_INCLUDE,
  });
  const recipients =
    input.intent === QaBugIntent.enum.submit
      ? await afterSubmit(tx, actor, current.id)
      : [];
  return { row, recipients };
}

/** 보내지 않은 칸을 비우는 초안 전체 저장이나 올리기 */
export async function writeDraft(
  tx: WriteTx,
  actor: FlowActor,
  bugId: string,
  input: UpdateQaBugInput,
): Promise<DraftWritten> {
  const current = await loadDraft(tx, actor, bugId);
  assertInputKind(input.kind);
  return saveDraft(tx, actor, current, {
    ...input,
    links: input.links ?? [],
    attachments: input.attachments ?? [],
  });
}

/** 보낸 칸만 바꾸는 초안 저장 */
export async function patchDraft(
  tx: WriteTx,
  actor: FlowActor,
  bugId: string,
  patch: PatchQaBugInput,
): Promise<DraftWritten> {
  const current = await loadDraft(tx, actor, bugId);
  return saveDraft(tx, actor, current, patchedDraft(current, patch));
}

/** 저장된 내용 그대로 올리기 */
export async function submitDraft(
  tx: WriteTx,
  actor: FlowActor,
  bugId: string,
): Promise<DraftWritten> {
  const current = await loadDraft(tx, actor, bugId);
  const kind =
    current.kind === QaBugKind.enum.improvement
      ? QaBugKind.enum.improvement
      : QaBugKind.enum.bug;
  const input: UpdateQaBugInput = {
    ...patchedDraft(current, { kind }),
    intent: QaBugIntent.enum.submit,
  };
  assertSubmitReady(input);
  return saveDraft(tx, actor, current, input);
}

function patchedDraft(
  current: DraftRow,
  patch: PatchQaBugInput,
): UpdateQaBugInput {
  return {
    ...patchedBody(current, patch),
    intent: QaBugIntent.enum.draft,
    qaCaseId: patch.qaCaseId === undefined ? current.qaCaseId : patch.qaCaseId,
  };
}
