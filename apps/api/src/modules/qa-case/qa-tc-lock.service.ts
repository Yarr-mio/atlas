import { Inject, Injectable } from '@nestjs/common';
import {
  type AcquireQaTcLockInput,
  QA_TC_LOCK_HEARTBEAT_MS,
  type QaTcLockGrant,
  type QaTcLockTokenInput,
  type QaTcWorkbookParam,
  SseOp,
} from '@polaris/schema';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';
import { databaseNow, lockQaCase } from '@/infra/prisma/index.ts';
import {
  expiryFrom,
  lockConflict,
  lockKey,
  QaTcAccess,
  type QaTcTx,
} from '@/modules/qa-case/qa-tc-access.ts';

function grant(lockToken: string, expiresAt: Date): QaTcLockGrant {
  return {
    lockToken,
    expiresAt: expiresAt.toISOString(),
    heartbeatIntervalMs: QA_TC_LOCK_HEARTBEAT_MS,
  };
}

async function validLock(
  tx: QaTcTx,
  userId: string,
  qaCaseId: string,
  lockToken: string,
) {
  const now = await databaseNow(tx);
  const lock = await tx.qaTcLock.findFirst({ where: { qaCaseId } });
  if (
    !lock ||
    lock.holderId !== userId ||
    lock.tokenHash !== sha256Hex(lockToken) ||
    lock.expiresAt.getTime() <= now.getTime()
  ) {
    throw lockConflict();
  }
  return now;
}

/** QA TC 편집 잠금 획득/연장/해제 */
@Injectable()
export class QaTcLockService {
  private readonly access: QaTcAccess;

  constructor(@Inject(QaTcAccess) access: QaTcAccess) {
    this.access = access;
  }

  async acquireLock(
    userId: string,
    params: QaTcWorkbookParam,
    input: AcquireQaTcLockInput,
  ): Promise<QaTcLockGrant> {
    const scope = await this.access.scope(userId, params, true);
    const workspaceId = scope.actor.workspaceId;
    const token = newRandomToken();
    const expiresAt = await this.access
      .tenant(scope.actor)
      .$transaction(async (tx) => {
        await lockQaCase(tx, workspaceId, params.qaCaseId);
        await this.access.requireWorkbook(tx, params.qaCaseId);
        const now = await databaseNow(tx);
        const current = await tx.qaTcLock.findFirst({
          where: { qaCaseId: params.qaCaseId },
        });
        const active =
          current !== null && current.expiresAt.getTime() > now.getTime();
        if (
          active &&
          (current.holderId !== userId || input.takeover !== true)
        ) {
          throw lockConflict();
        }
        const expires = expiryFrom(now);
        const data = {
          holderId: userId,
          tokenHash: sha256Hex(token),
          expiresAt: expires,
        };
        await tx.qaTcLock.upsert({
          where: lockKey(workspaceId, params.qaCaseId),
          create: { workspaceId, qaCaseId: params.qaCaseId, ...data },
          update: data,
        });
        return expires;
      });
    this.access.publish(scope, params.qaCaseId, SseOp.enum.updated);
    return grant(token, expiresAt);
  }

  async heartbeat(
    userId: string,
    params: QaTcWorkbookParam,
    input: QaTcLockTokenInput,
  ): Promise<QaTcLockGrant> {
    const scope = await this.access.scope(userId, params, true);
    const workspaceId = scope.actor.workspaceId;
    const expiresAt = await this.access
      .tenant(scope.actor)
      .$transaction(async (tx) => {
        await lockQaCase(tx, workspaceId, params.qaCaseId);
        await this.access.findCase(tx, null, params);
        const now = await validLock(
          tx,
          userId,
          params.qaCaseId,
          input.lockToken,
        );
        const expires = expiryFrom(now);
        await tx.qaTcLock.update({
          where: lockKey(workspaceId, params.qaCaseId),
          data: { expiresAt: expires },
        });
        return expires;
      });
    return grant(input.lockToken, expiresAt);
  }

  async releaseLock(
    userId: string,
    params: QaTcWorkbookParam,
    input: QaTcLockTokenInput,
  ): Promise<void> {
    const scope = await this.access.scope(userId, params, true);
    const workspaceId = scope.actor.workspaceId;
    const released = await this.access
      .tenant(scope.actor)
      .$transaction(async (tx) => {
        await lockQaCase(tx, workspaceId, params.qaCaseId);
        const lock = await tx.qaTcLock.findFirst({
          where: { qaCaseId: params.qaCaseId },
        });
        if (!lock) {
          return false;
        }
        if (
          lock.holderId !== userId ||
          lock.tokenHash !== sha256Hex(input.lockToken)
        ) {
          throw lockConflict();
        }
        await tx.qaTcLock.delete({
          where: lockKey(workspaceId, params.qaCaseId),
        });
        return true;
      });
    if (released) {
      this.access.publish(scope, params.qaCaseId, SseOp.enum.updated);
    }
  }
}
