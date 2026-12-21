import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type PatchQaTcWorkbookInput,
  QaTcContent,
  type QaTcWorkbook,
  type QaTcWorkbookParam,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { sha256Hex } from '@/common/crypto/token.ts';
import {
  databaseNow,
  isUniqueViolation,
  lockQaCase,
} from '@/infra/prisma/index.ts';
import {
  applyQaTcOperations,
  defaultQaTcContent,
} from '@/modules/qa-case/qa-tc-operations.ts';
import {
  jsonValue,
  lockConflict,
  QaTcAccess,
  type QaTcTx,
  WORKBOOK_NOT_FOUND,
} from '@/modules/qa-case/qa-tc-access.ts';

const VERSION_CONFLICT = 'TC 통합 문서가 그사이 바뀌었습니다.';

function versionConflict(current: number): AppError {
  return new AppError(
    ErrorCode.QaTcVersionConflict,
    HttpStatus.CONFLICT,
    VERSION_CONFLICT,
    { current },
  );
}

/** QA TC 통합 문서 조회/생성/변경 */
@Injectable()
export class QaTcService {
  private readonly access: QaTcAccess;

  constructor(@Inject(QaTcAccess) access: QaTcAccess) {
    this.access = access;
  }

  async get(userId: string, params: QaTcWorkbookParam): Promise<QaTcWorkbook> {
    const { actor } = await this.access.scope(userId, params, false);
    const tenant = this.access.tenant(actor);
    const workbook = await tenant.qaTcWorkbook.findFirst({
      where: { qaCaseId: params.qaCaseId },
      include: { editor: { select: { id: true, name: true } } },
    });
    if (!workbook) {
      throw notFoundError(WORKBOOK_NOT_FOUND);
    }
    const now = await databaseNow(tenant);
    const lock = await tenant.qaTcLock.findFirst({
      where: { qaCaseId: params.qaCaseId, expiresAt: { gt: now } },
      include: { holder: { select: { id: true, name: true } } },
    });
    return {
      qaCaseId: workbook.qaCaseId,
      version: workbook.version,
      content: QaTcContent.parse(workbook.content),
      lock: lock
        ? {
            userId: lock.holder.id,
            name: lock.holder.name,
            expiresAt: lock.expiresAt.toISOString(),
          }
        : null,
      updatedBy: { userId: workbook.editor.id, name: workbook.editor.name },
      updatedAt: workbook.updatedAt.toISOString(),
    };
  }

  async create(
    userId: string,
    params: QaTcWorkbookParam,
  ): Promise<QaTcWorkbook> {
    const scope = await this.access.scope(userId, params, true);
    let created = false;
    try {
      await this.access.tenant(scope.actor).qaTcWorkbook.create({
        data: {
          workspaceId: scope.actor.workspaceId,
          qaCaseId: params.qaCaseId,
          version: 1,
          content: jsonValue(defaultQaTcContent()),
          updatedBy: userId,
        },
      });
      created = true;
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
    }
    if (created) {
      this.access.publish(scope, params.qaCaseId, SseOp.enum.created);
    }
    return this.get(userId, params);
  }

  async patch(
    userId: string,
    params: QaTcWorkbookParam,
    input: PatchQaTcWorkbookInput,
  ): Promise<{ version: number }> {
    const scope = await this.access.scope(userId, params, true);
    const result = await this.access.tenant(scope.actor).$transaction((tx) =>
      this.applyPatch(tx, scope.actor.workspaceId, userId, {
        qaCaseId: params.qaCaseId,
        input,
      }),
    );
    if (result.changed) {
      this.access.publish(scope, params.qaCaseId, SseOp.enum.updated);
    }
    return { version: result.version };
  }

  private async applyPatch(
    tx: QaTcTx,
    workspaceId: string,
    userId: string,
    request: { qaCaseId: string; input: PatchQaTcWorkbookInput },
  ): Promise<{ version: number; changed: boolean }> {
    const { qaCaseId, input } = request;
    await lockQaCase(tx, workspaceId, qaCaseId);
    const workbook = await tx.qaTcWorkbook.findFirst({
      where: { qaCaseId },
    });
    if (!workbook) {
      throw notFoundError(WORKBOOK_NOT_FOUND);
    }
    const applied = await tx.qaTcRequest.findFirst({
      where: { qaCaseId, requestId: input.requestId },
    });
    if (applied) {
      return { version: applied.resultVersion, changed: false };
    }
    await assertLock(tx, userId, qaCaseId, input.lockToken);
    if (workbook.version !== input.baseVersion) {
      throw versionConflict(workbook.version);
    }
    const content = applyQaTcOperations(
      QaTcContent.parse(workbook.content),
      input.operations,
    );
    const nextVersion = workbook.version + 1;
    await tx.qaTcWorkbook.update({
      where: { id: workbook.id },
      data: {
        content: jsonValue(content),
        version: nextVersion,
        updatedBy: userId,
      },
    });
    await tx.qaTcRequest.create({
      data: {
        workspaceId,
        qaCaseId,
        requestId: input.requestId,
        resultVersion: nextVersion,
      },
    });
    return { version: nextVersion, changed: true };
  }
}

async function assertLock(
  tx: QaTcTx,
  userId: string,
  qaCaseId: string,
  lockToken: string,
): Promise<void> {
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
}
