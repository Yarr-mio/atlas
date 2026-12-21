import {
  checkQaTcDoc,
  diffQaTc,
  encodeQaTcDoc,
  qaTcDocFromState,
} from '@polaris/doc-model';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  QaTcActorKind,
  QaTcRejectedChangeList,
  qaTcCollabName,
} from '@polaris/schema';
import * as Y from 'yjs';
import { Database, lockQaCase } from '@/infra/prisma/index.ts';
import {
  type QaTcChangeActor,
  type QaTcPendingChange,
} from '@/modules/qa-case/qa-tc-change-log.ts';
import { withAddedCells } from '@/modules/qa-case/qa-tc-rejected-cells.ts';
import {
  groupItems,
  writeGroup,
  type RejectedGroup,
} from '@/modules/qa-case/qa-tc-rejected-write.ts';
import {
  qaTcStateBytes,
  storedQaTcDoc,
} from '@/modules/qa-case/qa-tc-state.ts';
import { QaTcStoreService } from '@/modules/qa-case/qa-tc-store.service.ts';

export interface QaTcRejectedTarget {
  workspaceId: string;
  qaCaseId: string;
}

/** 저장 거절로 빠진 변경을 정상 TC 문서와 분리해 보관하고 조회 */
@Injectable()
export class QaTcRejectedChanges {
  private readonly logger = new Logger(QaTcRejectedChanges.name);
  private readonly db: Database;
  private readonly store: QaTcStoreService;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    @Inject(Database) db: Database,
    @Inject(QaTcStoreService) store: QaTcStoreService,
  ) {
    this.db = db;
    this.store = store;
  }

  /** 수신 변경을 마지막 검증 통과 상태 위에 적용한 사본, 복구로 지워진 항목도 포함 */
  candidate(baseline: Uint8Array, update: Uint8Array): Y.Doc {
    const doc = qaTcDocFromState(baseline);
    Y.applyUpdate(doc, update);
    return doc;
  }

  capture(input: {
    target: QaTcRejectedTarget;
    baseline: Uint8Array;
    rejected: Y.Doc;
    pending: readonly QaTcPendingChange[];
    fallback: QaTcChangeActor;
  }): void {
    this.queue = this.queue
      .then(() => this.persist(input))
      .catch((error: unknown) => {
        this.logger.error('거절된 TC 변경 보관 실패', error);
      });
  }

  private async persist(input: {
    target: QaTcRejectedTarget;
    baseline: Uint8Array;
    rejected: Y.Doc;
    pending: readonly QaTcPendingChange[];
    fallback: QaTcChangeActor;
  }): Promise<void> {
    const check = checkQaTcDoc(input.rejected);
    if (check.ok) {
      return;
    }
    const before = qaTcDocFromState(input.baseline);
    const items = withAddedCells(
      before,
      input.rejected,
      diffQaTc(before, input.rejected),
    );
    before.destroy();
    if (items.length === 0) {
      return;
    }
    const state = new Uint8Array(encodeQaTcDoc(input.rejected));
    const groups = groupItems(items, input.pending, input.fallback);
    await this.write(input.target, groups, check.message ?? 'content', state);
  }

  /** 업로드 주체와 구분한 작성자 미확인 복구 데이터 저장 */
  async upload(target: QaTcRejectedTarget, state: Uint8Array): Promise<void> {
    const row = await this.db
      .tenant(target.workspaceId)
      .qaTcWorkbook.findFirst({ where: { qaCaseId: target.qaCaseId } });
    if (!row) {
      return;
    }
    const baselineDoc = storedQaTcDoc(row);
    const uploaded = qaTcDocFromState(state);
    const live = this.store.validBaseline(qaTcCollabName(target.qaCaseId));
    try {
      await this.flushed();
      await this.persist({
        target,
        baseline: live ?? qaTcStateBytes(baselineDoc),
        rejected: uploaded,
        pending: [],
        fallback: rejectedFallback(null),
      });
    } finally {
      baselineDoc.destroy();
      uploaded.destroy();
    }
  }

  async flushed(): Promise<void> {
    await this.queue;
  }

  private async write(
    target: QaTcRejectedTarget,
    groups: readonly RejectedGroup[],
    reason: string,
    state: Uint8Array,
  ): Promise<void> {
    await this.db.tenant(target.workspaceId).$transaction(async (tx) => {
      await lockQaCase(tx, target.workspaceId, target.qaCaseId);
      const workbook = await tx.qaTcWorkbook.findFirst({
        where: { qaCaseId: target.qaCaseId },
        select: { id: true },
      });
      if (!workbook) {
        return;
      }
      for (const group of groups) {
        await writeGroup(tx, {
          target,
          workbookId: workbook.id,
          group,
          reason,
          state,
        });
      }
    });
  }

  async list(
    target: QaTcRejectedTarget,
  ): Promise<QaTcRejectedChangeList['items']> {
    await this.flushed();
    const tenant = this.db.tenant(target.workspaceId);
    const rows = await tenant.qaTcRejectedChange.findMany({
      where: { qaCaseId: target.qaCaseId },
      orderBy: [{ rejectedAt: 'desc' }, { id: 'desc' }],
    });
    const items = await tenant.qaTcRejectedChangeItem.findMany({
      where: { qaCaseId: target.qaCaseId },
      orderBy: { position: 'asc' },
    });
    const userIds = rows.flatMap((row) => (row.userId ? [row.userId] : []));
    const users = await tenant.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true },
    });
    return QaTcRejectedChangeList.parse({
      items: rows.map((row) => {
        const actor = users.find((user) => user.id === row.userId);
        return {
          id: row.id,
          qaCaseId: row.qaCaseId,
          actor: actor ? { userId: actor.id, name: actor.name } : null,
          actorKind: row.actorKind,
          viaGrantId: row.viaGrantId,
          requestId: row.requestId,
          reason: row.reason,
          rejectedAt: row.rejectedAt.toISOString(),
          state: Buffer.from(row.state).toString('base64'),
          items: items
            .filter((item) => item.rejectedChangeId === row.id)
            .map((item) => ({
              sheetId: item.sheetId,
              rowId: item.rowId,
              columnId: item.columnId,
              target: item.target,
              field: item.field,
              changeType: item.changeType,
              beforeValue: item.beforeValue,
              afterValue: item.afterValue,
            })),
        };
      }),
    }).items;
  }
}

export const rejectedFallback = (
  userId: string | null,
  actorKind: QaTcActorKind = QaTcActorKind.user,
): QaTcChangeActor => ({
  userId,
  actorKind,
  viaGrantId: null,
  requestId: null,
});
