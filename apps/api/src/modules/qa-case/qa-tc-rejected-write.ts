import { createHash } from 'node:crypto';
import type { QaTcHistoryEntry } from '@polaris/doc-model';
import type { QaTcTx } from '@/modules/qa-case/qa-tc-access.ts';
import type {
  QaTcChangeActor,
  QaTcPendingChange,
} from '@/modules/qa-case/qa-tc-change-log.ts';
import type { QaTcRejectedTarget } from '@/modules/qa-case/qa-tc-rejected.ts';

export interface RejectedGroup {
  actor: QaTcChangeActor;
  items: QaTcHistoryEntry[];
}

export function hash(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function sameEntry(a: QaTcHistoryEntry, b: QaTcHistoryEntry): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function actorOf(
  item: QaTcHistoryEntry,
  pending: readonly QaTcPendingChange[],
  fallback: QaTcChangeActor,
): QaTcChangeActor {
  for (let index = pending.length - 1; index >= 0; index -= 1) {
    const change = pending[index];
    if (change?.items.some((candidate) => sameEntry(candidate, item))) {
      return change.actor;
    }
  }
  return fallback;
}

export function groupItems(
  items: readonly QaTcHistoryEntry[],
  pending: readonly QaTcPendingChange[],
  fallback: QaTcChangeActor,
): RejectedGroup[] {
  const groups: RejectedGroup[] = [];
  for (const item of items) {
    const actor = actorOf(item, pending, fallback);
    const key = JSON.stringify(actor);
    const group = groups.find(
      (candidate) => JSON.stringify(candidate.actor) === key,
    );
    if (group) {
      group.items.push(item);
    } else {
      groups.push({ actor, items: [item] });
    }
  }
  return groups;
}

function json(
  value: QaTcHistoryEntry['beforeValue'],
): string | number | boolean | undefined {
  return value === null ? undefined : value;
}

export async function writeGroup(
  tx: QaTcTx,
  input: {
    target: QaTcRejectedTarget;
    workbookId: string;
    group: RejectedGroup;
    reason: string;
    state: Uint8Array;
  },
): Promise<void> {
  const { target, group } = input;
  const fingerprints = group.items.map((item) => hash(item));
  const existing = await tx.qaTcRejectedChangeItem.findMany({
    where: { qaCaseId: target.qaCaseId, fingerprint: { in: fingerprints } },
    select: { fingerprint: true },
  });
  const known = new Set(existing.map((item) => item.fingerprint));
  const fresh = group.items
    .map((item, position) => ({
      item,
      position,
      fingerprint: fingerprints[position]!,
    }))
    .filter((entry) => !known.has(entry.fingerprint));
  if (fresh.length === 0) {
    return;
  }
  const fingerprint = hash(fresh.map((entry) => entry.fingerprint));
  const created = await tx.qaTcRejectedChange.create({
    data: {
      workspaceId: target.workspaceId,
      qaCaseId: target.qaCaseId,
      workbookId: input.workbookId,
      userId: group.actor.userId,
      actorKind: group.actor.actorKind,
      viaGrantId: group.actor.viaGrantId,
      requestId: group.actor.requestId,
      reason: input.reason,
      fingerprint,
      state: Uint8Array.from(input.state),
    },
    select: { id: true },
  });
  await writeItems(tx, {
    target,
    rejectedChangeId: created.id,
    fresh,
  });
}

async function writeItems(
  tx: QaTcTx,
  input: {
    target: QaTcRejectedTarget;
    rejectedChangeId: string;
    fresh: { item: QaTcHistoryEntry; position: number; fingerprint: string }[];
  },
): Promise<void> {
  await tx.qaTcRejectedChangeItem.createMany({
    data: input.fresh.map(({ item, position, fingerprint }) => ({
      workspaceId: input.target.workspaceId,
      rejectedChangeId: input.rejectedChangeId,
      qaCaseId: input.target.qaCaseId,
      position,
      sheetId: item.sheetId,
      rowId: item.rowId,
      columnId: item.columnId,
      target: item.target,
      field: item.field,
      changeType: item.changeType,
      beforeValue: json(item.beforeValue),
      afterValue: json(item.afterValue),
      fingerprint,
    })),
  });
}
