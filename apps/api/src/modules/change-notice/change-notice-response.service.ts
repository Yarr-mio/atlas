import { Inject, Injectable } from '@nestjs/common';
import {
  InboxKind,
  type InboxItemParam,
  type RespondChangeNoticeInput,
  SseOp,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import {
  documentVersionUpdated,
  inboxItemChanged,
  RealtimeBus,
} from '@/infra/realtime/index.ts';
import { deliverInbox, InboxRepeat } from '@/modules/inbox/inbox-delivery.ts';
import type { StoreTx } from '@/modules/document/document-store-steps.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

const NOTICE_NOT_FOUND = '응답할 기획 변경 요청을 찾을 수 없습니다.';

const NOTICE_SELECT = {
  id: true,
  versionId: true,
  version: {
    select: {
      createdBy: true,
      document: { select: { id: true, projectId: true, ownerId: true } },
    },
  },
} as const;

interface NoticeRow {
  id: string;
  versionId: string;
  version: {
    /** 그 버전에 태그를 단 사람 */
    createdBy: string;
    document: { id: string; projectId: string; ownerId: string | null };
  };
}

interface ResponseTarget {
  workspaceId: string;
  userId: string;
  itemId: string;
  notice: NoticeRow;
}

/** 확인함 · 반영함을 적는다. 처음 확인한 시각은 다시 답해도 그대로다 */
async function writeAnswer(
  tx: StoreTx,
  noticeId: string,
  applied: boolean | undefined,
): Promise<void> {
  const now = new Date();
  await tx.changeNotice.updateMany({
    where: { id: noticeId, acknowledgedAt: null },
    data: { acknowledgedAt: now },
  });
  if (applied === undefined) {
    return;
  }
  await tx.changeNotice.updateMany({
    where: { id: noticeId, appliedAt: applied ? null : { not: null } },
    data: { appliedAt: applied ? now : null },
  });
}

/** 일정 영향 메모를 적고 기획 담당에게 알린다(CD-24). 담당이 비었으면 그 버전에 태그를 단 사람이 받는다. 같은 메모를 다시 보내면 알리지 않는다 */
async function writeScheduleImpact(
  tx: StoreTx,
  { workspaceId, userId, notice }: ResponseTarget,
  note: string,
): Promise<string[]> {
  const { count } = await tx.changeNotice.updateMany({
    where: {
      id: notice.id,
      OR: [{ scheduleImpactNote: null }, { scheduleImpactNote: { not: note } }],
    },
    data: { scheduleImpactNote: note },
  });
  if (count === 0) {
    return [];
  }
  return deliverInbox(tx, {
    workspaceId,
    kind: InboxKind.enum.schedule_impact,
    sourceId: notice.id,
    actorId: userId,
    candidateIds: [notice.version.document.ownerId ?? notice.version.createdBy],
    repeat: InboxRepeat.Reopen,
  });
}

/** 기획 변경 알림에 답하기(CD-23): 받은 본인만. `확인함`을 눌러야 받은함에서 해결된다 */
@Injectable()
export class ChangeNoticeResponseService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly bus: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(RealtimeBus) bus: RealtimeBus,
  ) {
    this.db = db;
    this.access = access;
    this.bus = bus;
  }

  async respond(
    userId: string,
    { ws, itemId }: InboxItemParam,
    input: RespondChangeNoticeInput,
  ): Promise<void> {
    const { workspaceId } = await this.access.actorFor(ws, userId);
    const tenant = this.db.tenant(workspaceId);
    const item = await tenant.inboxItem.findFirst({
      where: {
        id: itemId,
        recipientId: userId,
        kind: InboxKind.enum.plan_change,
      },
      select: { changeNotice: { select: NOTICE_SELECT } },
    });
    if (!item?.changeNotice) {
      throw notFoundError(NOTICE_NOT_FOUND);
    }
    const target = { workspaceId, userId, itemId, notice: item.changeNotice };
    const plannerIds = await tenant.$transaction((tx) =>
      this.write(tx, target, input),
    );
    this.publish(target, plannerIds);
  }

  private async write(
    tx: StoreTx,
    target: ResponseTarget,
    { applied, scheduleImpactNote }: RespondChangeNoticeInput,
  ): Promise<string[]> {
    await writeAnswer(tx, target.notice.id, applied);
    await tx.inboxItem.updateMany({
      where: { id: target.itemId, resolvedAt: null },
      data: { resolvedAt: new Date() },
    });
    return scheduleImpactNote === undefined
      ? []
      : writeScheduleImpact(tx, target, scheduleImpactNote);
  }

  /** 받은 사람의 받은함, 버전 창의 확인 n/m, 기획 담당의 받은함을 다시 그린다 */
  private publish(
    { workspaceId, userId, notice }: ResponseTarget,
    plannerIds: readonly string[],
  ): void {
    const { document } = notice.version;
    this.bus.publish(
      workspaceId,
      inboxItemChanged(userId, SseOp.enum.updated),
      documentVersionUpdated(document.projectId, document.id, notice.versionId),
      ...plannerIds.map((id) => inboxItemChanged(id, SseOp.enum.created)),
    );
  }
}
