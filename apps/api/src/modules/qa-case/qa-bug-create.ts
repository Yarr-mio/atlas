import { type CreateQaBugInput, QaBugIntent } from '@polaris/schema';
import { afterSubmit } from '@/modules/qa-case/qa-bug-flow.ts';
import { BUG_INCLUDE } from '@/modules/qa-case/qa-bug-view.ts';
import {
  blank,
  kindFields,
  missingProject,
  prepareWrite,
  replaceAttachments,
  replaceLinks,
  writeStatus,
  type WriteTx,
} from '@/modules/qa-case/qa-bug-write.ts';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

/** 리포트 행, 연결, 첨부, 올리기 기록을 한 쓰기로 저장 */
export async function insertBug(
  tx: WriteTx,
  args: {
    actor: WorkspaceActor;
    projectId: string;
    userId: string;
    input: CreateQaBugInput;
  },
) {
  const prepared = await prepareWrite(tx, args.projectId, args.input);
  const seq = await nextSeq(tx, args.projectId);
  const created = await tx.qaBugReport.create({
    data: createData(args, seq, prepared.seq),
  });
  await replaceLinks(tx, args.actor.workspaceId, created.id, prepared.links);
  await replaceAttachments(
    tx,
    args.actor.workspaceId,
    created.id,
    args.input.attachments ?? [],
  );
  const recipients = await submitNotice(tx, args, created.id);
  const row = await tx.qaBugReport.findFirstOrThrow({
    where: { id: created.id },
    include: BUG_INCLUDE,
  });
  return { row, recipients };
}

async function nextSeq(tx: WriteTx, projectId: string): Promise<number> {
  const [numbered] = await tx.project.updateManyAndReturn({
    where: { id: projectId, deletedAt: null },
    data: { bugSeq: { increment: 1 } },
  });
  if (!numbered) {
    throw missingProject();
  }
  return numbered.bugSeq;
}

function createData(
  args: {
    actor: WorkspaceActor;
    projectId: string;
    userId: string;
    input: CreateQaBugInput;
  },
  seq: number,
  qaCaseSeq: number | null,
) {
  const { input } = args;
  return {
    workspaceId: args.actor.workspaceId,
    projectId: args.projectId,
    seq,
    kind: input.kind,
    title: input.title,
    featureArea: blank(input.featureArea),
    severity: input.severity ?? null,
    environment: input.environment ?? null,
    ownerPart: input.ownerPart ?? null,
    status: writeStatus(input.intent),
    qaCaseId: input.qaCaseId ?? null,
    qaCaseSeq,
    createdBy: args.userId,
    ...kindFields(input),
  };
}

async function submitNotice(
  tx: WriteTx,
  args: {
    actor: WorkspaceActor;
    projectId: string;
    userId: string;
    input: CreateQaBugInput;
  },
  bugId: string,
): Promise<string[]> {
  if (args.input.intent !== QaBugIntent.enum.submit) {
    return [];
  }
  return afterSubmit(
    tx,
    {
      workspaceId: args.actor.workspaceId,
      userId: args.userId,
      projectId: args.projectId,
    },
    bugId,
  );
}
