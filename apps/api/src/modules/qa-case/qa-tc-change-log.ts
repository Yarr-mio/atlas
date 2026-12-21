import { diffQaTc, type QaTcHistoryEntry } from '@polaris/doc-model';
import { QaTcActorKind } from '@polaris/schema';
import * as Y from 'yjs';
import type { Prisma } from '@/infra/prisma/index.ts';
import type { QaTcTx } from '@/modules/qa-case/qa-tc-access.ts';
import { cloneQaTcDoc } from '@/modules/qa-case/qa-tc-state.ts';

export interface QaTcChangeActor {
  userId: string | null;
  actorKind: QaTcActorKind;
  viaGrantId: string | null;
  requestId: string | null;
}

export interface QaTcPendingChange {
  actor: QaTcChangeActor;
  items: QaTcHistoryEntry[];
}

/** 저장 전 변경 이벤트를 문서별로 모음 */
export class QaTcChangeLog {
  private readonly snapshots = new Map<string, Y.Doc>();
  private readonly pending = new Map<string, QaTcPendingChange[]>();

  remember(name: string, doc: Y.Doc): void {
    this.snapshots.set(name, cloneQaTcDoc(doc));
  }

  record(name: string, doc: Y.Doc, actor: QaTcChangeActor): void {
    const previous = this.snapshots.get(name);
    if (previous) {
      const items = diffQaTc(previous, doc);
      if (items.length > 0) {
        const list = this.pending.get(name) ?? [];
        list.push({ actor, items });
        this.pending.set(name, list);
      }
    }
    this.remember(name, doc);
  }

  list(name: string): QaTcPendingChange[] {
    return [...(this.pending.get(name) ?? [])];
  }

  removeStored(name: string, stored: readonly QaTcPendingChange[]): void {
    const rest = (this.pending.get(name) ?? []).filter(
      (change) => !stored.includes(change),
    );
    if (rest.length === 0) {
      this.pending.delete(name);
    } else {
      this.pending.set(name, rest);
    }
  }

  /** 복구된 상태를 다음 비교 기준으로 기록 */
  resetSnapshot(name: string, doc: Y.Doc): void {
    this.remember(name, doc);
  }

  pendingCount(name: string): number {
    return this.pending.get(name)?.length ?? 0;
  }

  /** 거절된 변경이 추가한 이력만 제거 */
  dropSince(name: string, count: number): void {
    const list = this.pending.get(name);
    if (list && list.length > count) {
      list.length = count;
    }
  }

  forget(name: string): void {
    this.snapshots.delete(name);
    this.pending.delete(name);
  }
}

function json(
  value: QaTcHistoryEntry['beforeValue'],
): Prisma.InputJsonValue | undefined {
  return value === null ? undefined : value;
}

export async function writeQaTcChanges(
  tx: QaTcTx,
  target: { workspaceId: string; qaCaseId: string; workbookId: string },
  changes: readonly QaTcPendingChange[],
): Promise<void> {
  for (const change of changes) {
    const created = await tx.qaTcChange.create({
      data: {
        ...target,
        userId: change.actor.userId,
        actorKind: change.actor.actorKind,
        viaGrantId: change.actor.viaGrantId,
        requestId: change.actor.requestId,
      },
      select: { id: true },
    });
    await tx.qaTcChangeItem.createMany({
      data: change.items.map((item, position) => ({
        workspaceId: target.workspaceId,
        changeId: created.id,
        position,
        sheetId: item.sheetId,
        rowId: item.rowId,
        columnId: item.columnId,
        target: item.target,
        field: item.field,
        changeType: item.changeType,
        beforeValue: json(item.beforeValue),
        afterValue: json(item.afterValue),
      })),
    });
  }
}
