import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  checkQaTcDoc,
  encodeQaTcDoc,
  diffQaTc,
  projectQaTc,
  restoreState,
} from '@polaris/doc-model';
import { QaTcActorKind, qaTcCollabName } from '@polaris/schema';
import { setTimeout as sleep } from 'node:timers/promises';
import * as Y from 'yjs';
import { Database, lockQaCase } from '@/infra/prisma/index.ts';
import type { StoreResult } from '@/modules/document/document-store.service.ts';
import {
  QaTcChangeLog,
  type QaTcChangeActor,
  writeQaTcChanges,
} from '@/modules/qa-case/qa-tc-change-log.ts';
import type { QaTcCollabContext } from '@/modules/qa-case/qa-tc-collab-access.ts';
import type { QaTcTx } from '@/modules/qa-case/qa-tc-access.ts';
import {
  qaTcProjection,
  qaTcStateBytes,
  storedQaTcDoc,
} from '@/modules/qa-case/qa-tc-state.ts';
import { qaTcRowLinksValid } from '@/modules/qa-case/qa-tc-row-links.ts';

const STORE_ATTEMPTS = 3;
const RETRY_DELAY_MS = 200;

export interface QaTcPendingRequest {
  requestId: string;
  userId: string;
  viaGrantId: string | null;
}

export interface QaTcStoreTarget {
  workspaceId: string;
  qaCaseId: string;
}

function sameState(a: Uint8Array, b: Uint8Array): boolean {
  return Buffer.from(a).equals(Buffer.from(b));
}

/** TC Y.Doc 불러오기와 저장, 검증과 Projection과 이력은 한 트랜잭션 */
@Injectable()
export class QaTcStoreService {
  private readonly logger = new Logger(QaTcStoreService.name);
  readonly changes = new QaTcChangeLog();
  private readonly lastSaved = new Map<string, Uint8Array>();
  private readonly lastValid = new Map<string, Uint8Array>();
  private readonly recovering = new Set<string>();
  private readonly rejected = new Set<string>();
  readonly requests = new Map<string, QaTcPendingRequest[]>();

  addRequest(name: string, request: QaTcPendingRequest): void {
    const list = this.requests.get(name) ?? [];
    list.push(request);
    this.requests.set(name, list);
  }

  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
  }

  async loadInto(target: QaTcStoreTarget, document: Y.Doc): Promise<void> {
    const row = await this.db
      .tenant(target.workspaceId)
      .qaTcWorkbook.findFirst({ where: { qaCaseId: target.qaCaseId } });
    if (!row) {
      return;
    }
    const stored = storedQaTcDoc(row);
    Y.applyUpdate(document, encodeQaTcDoc(stored), 'server');
    const name = qaTcCollabName(target.qaCaseId);
    this.changes.remember(name, document);
    this.lastSaved.set(name, qaTcStateBytes(stored));
    this.lastValid.set(name, qaTcStateBytes(document));
  }

  /**
   * 검증 실패 변경의 마지막 검증 통과 상태로 복구
   * 저장 전이라도 검증을 통과한 다른 변경 포함
   */
  rejectLinks(name: string, document: Y.Doc): StoreResult {
    const baseline = this.lastValid.get(name) ?? this.lastSaved.get(name);
    if (baseline) {
      this.recovering.add(name);
      try {
        restoreState(document, baseline);
      } finally {
        this.recovering.delete(name);
      }
      this.changes.resetSnapshot(name, document);
    }
    this.rejected.add(name);
    return { ok: false, paths: ['links'] };
  }

  recoverIfInvalid(name: string, document: Y.Doc): StoreResult {
    if (this.recovering.has(name)) {
      return { ok: true };
    }
    const check = checkQaTcDoc(document);
    if (check.ok) {
      this.lastValid.set(name, qaTcStateBytes(document));
      return { ok: true };
    }
    const baseline = this.lastValid.get(name) ?? this.lastSaved.get(name);
    if (baseline) {
      this.recovering.add(name);
      try {
        restoreState(document, baseline);
      } finally {
        this.recovering.delete(name);
      }
      this.changes.resetSnapshot(name, document);
    }
    this.rejected.add(name);
    return { ok: false, paths: [check.message ?? 'content'] };
  }

  /** 변경 시점에 이미 거절을 알린 문서는 저장 시점에 다시 알리지 않음 */
  takeRejected(name: string): boolean {
    return this.rejected.delete(name);
  }

  isRecovering(name: string): boolean {
    return this.recovering.has(name);
  }

  validBaseline(name: string): Uint8Array | undefined {
    return this.lastValid.get(name) ?? this.lastSaved.get(name);
  }

  recordUserChange(context: QaTcCollabContext, document: Y.Doc): void {
    this.changes.record(qaTcCollabName(context.qaCaseId), document, {
      userId: context.userId,
      actorKind: QaTcActorKind.user,
      viaGrantId: null,
      requestId: null,
    });
  }

  forget(name: string): void {
    this.changes.forget(name);
    this.lastSaved.delete(name);
    this.lastValid.delete(name);
    this.rejected.delete(name);
  }

  async store(target: QaTcStoreTarget, doc: Y.Doc): Promise<StoreResult> {
    const check = this.recoverIfInvalid(qaTcCollabName(target.qaCaseId), doc);
    if (!check.ok && !checkQaTcDoc(doc).ok) {
      return check;
    }
    for (let attempt = 1; ; attempt += 1) {
      try {
        await this.commit(target, doc);
        return check.ok ? { ok: true } : check;
      } catch (error) {
        if (error instanceof QaTcLinkError) {
          return this.rejectLinks(qaTcCollabName(target.qaCaseId), doc);
        }
        if (attempt >= STORE_ATTEMPTS) {
          throw error;
        }
        this.logger.warn(`TC ${target.qaCaseId} 저장 실패, 다시 시도`);
        await sleep(RETRY_DELAY_MS * attempt);
      }
    }
  }

  private async commit(target: QaTcStoreTarget, doc: Y.Doc): Promise<void> {
    const name = qaTcCollabName(target.qaCaseId);
    const pending = this.changes.list(name);
    const requests = [...(this.requests.get(name) ?? [])];
    const state = qaTcStateBytes(doc);
    await this.db.tenant(target.workspaceId).$transaction(async (tx) => {
      await lockQaCase(tx, target.workspaceId, target.qaCaseId);
      const row = await tx.qaTcWorkbook.findFirst({
        where: { qaCaseId: target.qaCaseId },
      });
      if (!row) {
        return;
      }
      const stored = storedQaTcDoc(row);
      await assertRowLinks(tx, target.qaCaseId, doc);
      const changed = !sameState(qaTcStateBytes(stored), state);
      const contentChanged = diffQaTc(stored, doc).length > 0;
      const author = pending.at(-1)?.actor;
      await tx.qaTcWorkbook.update({
        where: { id: row.id },
        data: {
          state,
          content: qaTcProjection(doc),
          ...modificationData(contentChanged, row, author),
          ...(changed ? {} : { updatedAt: row.updatedAt }),
        },
      });
      await writeQaTcChanges(
        tx,
        {
          workspaceId: target.workspaceId,
          qaCaseId: target.qaCaseId,
          workbookId: row.id,
        },
        pending,
      );
      await writeRequests(tx, {
        target,
        requests,
        version: row.version + (contentChanged ? 1 : 0),
      });
    });
    this.changes.removeStored(name, pending);
    const remaining = (this.requests.get(name) ?? []).filter(
      (request) => !requests.includes(request),
    );
    this.requests.set(name, remaining);
    this.lastSaved.set(name, state);
    if (checkQaTcDoc(doc).ok) {
      this.lastValid.set(name, state);
    }
  }
}

function modificationData(
  contentChanged: boolean,
  row: {
    updatedAt: Date;
    updatedBy: string;
    updatedActorKind: QaTcActorKind;
    updatedViaGrantId: string | null;
  },
  author: QaTcChangeActor | undefined,
) {
  if (!contentChanged) {
    return { updatedAt: row.updatedAt };
  }
  return {
    version: { increment: 1 },
    updatedBy: author?.userId ?? row.updatedBy,
    updatedActorKind: author?.actorKind ?? row.updatedActorKind,
    updatedViaGrantId: author ? author.viaGrantId : row.updatedViaGrantId,
  };
}

async function writeRequests(
  tx: QaTcTx,
  input: {
    target: QaTcStoreTarget;
    requests: readonly QaTcPendingRequest[];
    version: number;
  },
): Promise<void> {
  const { target, requests, version } = input;
  for (const request of requests) {
    await tx.qaTcRequest.upsert({
      where: {
        workspaceId_qaCaseId_requestId: {
          workspaceId: target.workspaceId,
          qaCaseId: target.qaCaseId,
          requestId: request.requestId,
        },
      },
      create: {
        workspaceId: target.workspaceId,
        qaCaseId: target.qaCaseId,
        requestId: request.requestId,
        resultVersion: version,
        userId: request.userId,
        actorKind: QaTcActorKind.agent,
        viaGrantId: request.viaGrantId,
      },
      update: {},
    });
  }
}

class QaTcLinkError extends Error {
  constructor() {
    super('TC 행 연결이 올바르지 않습니다.');
  }
}

async function assertRowLinks(
  tx: QaTcTx,
  qaCaseId: string,
  doc: Y.Doc,
): Promise<void> {
  const qaCase = await tx.qaCase.findFirst({
    where: { id: qaCaseId },
    select: { projectId: true },
  });
  if (
    qaCase &&
    !(await qaTcRowLinksValid(tx, qaCase.projectId, projectQaTc(doc)))
  ) {
    throw new QaTcLinkError();
  }
}

export const userActor = (userId: string): QaTcChangeActor => ({
  userId,
  actorKind: QaTcActorKind.user,
  viaGrantId: null,
  requestId: null,
});
