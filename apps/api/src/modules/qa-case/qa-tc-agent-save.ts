import { HttpStatus } from '@nestjs/common';
import {
  applyQaTcOperation,
  checkQaTcDoc,
  qaTcCellValue,
  QaTcCommandError,
} from '@polaris/doc-model';
import {
  ErrorCode,
  QaTcActorKind,
  qaTcCollabName,
  QaTcOperationType,
  type QaTcAgentOperation,
  type QaTcWorkbookParam,
  type SaveQaTcAgentDraftInput,
  SseOp,
} from '@polaris/schema';
import * as Y from 'yjs';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { QA_TC_CONTEXT_KIND } from '@/modules/qa-case/qa-tc-collab-access.ts';
import {
  assertQaTcAgentOperations,
  parseQaTcAgentDraftInput,
} from '@/modules/qa-case/qa-tc-agent-operations.ts';
import {
  type QaTcAccess,
  WORKBOOK_NOT_FOUND,
} from '@/modules/qa-case/qa-tc-access.ts';
import type { QaTcLiveDocuments } from '@/modules/qa-case/qa-tc-live.ts';
import { replayedVersion } from '@/modules/qa-case/qa-tc-request-actor.ts';
import { cloneQaTcDoc } from '@/modules/qa-case/qa-tc-state.ts';
import { agentResultProblem } from '@/modules/qa-case/qa-tc-agent-result.ts';
import type { QaTcStoreService } from '@/modules/qa-case/qa-tc-store.service.ts';

export interface AgentSaveServices {
  access: QaTcAccess;
  live: QaTcLiveDocuments;
  store: QaTcStoreService;
}

const queues = new Map<string, Promise<unknown>>();
const QaTcFailure = { limit: 'limit' } as const;

function conflict(message: string): AppError {
  return new AppError(
    ErrorCode.QaTcVersionConflict,
    HttpStatus.CONFLICT,
    message,
  );
}

function serial<T>(key: string, run: () => Promise<T>): Promise<T> {
  const previous = queues.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(run);
  queues.set(key, next);
  return next.finally(() => {
    if (queues.get(key) === next) {
      queues.delete(key);
    }
  });
}

function checkPreconditions(
  copy: Y.Doc,
  operations: readonly QaTcAgentOperation[],
): void {
  const written = new Map<string, string>();
  for (const operation of operations) {
    if (operation.type !== QaTcOperationType.set_cell) {
      continue;
    }
    const key = `${operation.rowId}:${operation.columnId}`;
    const current =
      written.get(key) ??
      qaTcCellValue(copy, operation.rowId, operation.columnId);
    const expected =
      operation.expectedValue ?? (written.has(key) ? current : '');
    if (current !== expected) {
      throw conflict('에이전트가 읽은 뒤 셀 값이 바뀌었습니다.');
    }
    written.set(key, operation.value);
  }
}

/** 사본에 모든 작업을 적용하고 검증한 변경만 반환 */
export function prepareAgentUpdate(
  live: Y.Doc,
  operations: readonly QaTcAgentOperation[],
): Uint8Array {
  const copy = cloneQaTcDoc(live);
  checkPreconditions(copy, operations);
  const before = Y.encodeStateVector(copy);
  try {
    for (const operation of operations) {
      applyQaTcOperation(copy, operation, 'agent');
    }
  } catch (error) {
    if (error instanceof QaTcCommandError) {
      throw new AppError(
        error.reason === QaTcFailure.limit
          ? ErrorCode.QaTcLimitExceeded
          : ErrorCode.RequestInvalid,
        HttpStatus.BAD_REQUEST,
        error.message,
      );
    }
    throw error;
  }
  const resultProblem = agentResultProblem(copy, operations);
  if (resultProblem) {
    throw new AppError(
      ErrorCode.RequestInvalid,
      HttpStatus.BAD_REQUEST,
      resultProblem,
    );
  }
  const check = checkQaTcDoc(copy);
  if (!check.ok) {
    throw new AppError(
      check.reason === QaTcFailure.limit
        ? ErrorCode.QaTcLimitExceeded
        : ErrorCode.RequestInvalid,
      HttpStatus.BAD_REQUEST,
      check.message ?? 'TC 통합 문서 내용이 올바르지 않습니다.',
    );
  }
  return new Uint8Array(Y.encodeStateAsUpdate(copy, before));
}

interface AgentRequest {
  userId: string;
  params: QaTcWorkbookParam;
  input: SaveQaTcAgentDraftInput;
  viaGrantId: string | null;
}

async function replay(
  services: AgentSaveServices,
  request: AgentRequest,
  workspaceId: string,
): Promise<number | null> {
  const applied = await services.access
    .tenant({
      workspaceId,
    } as never)
    .qaTcRequest.findFirst({
      where: {
        qaCaseId: request.params.qaCaseId,
        requestId: request.input.requestId,
      },
    });
  if (!applied) {
    return null;
  }
  return replayedVersion(applied, {
    userId: request.userId,
    actorKind: QaTcActorKind.agent,
    viaGrantId: request.viaGrantId,
  });
}

async function applyAgent(
  services: AgentSaveServices,
  request: AgentRequest,
  workspaceId: string,
): Promise<{ version: number; changed: boolean }> {
  const { qaCaseId } = request.params;
  const tenant = services.access.tenant({ workspaceId } as never);
  const workbook = await tenant.qaTcWorkbook.findFirst({ where: { qaCaseId } });
  if (!workbook) {
    throw notFoundError(WORKBOOK_NOT_FOUND);
  }
  const previous = await replay(services, request, workspaceId);
  if (previous !== null) {
    return { version: previous, changed: false };
  }
  assertQaTcAgentOperations(request.input.operations);
  await services.live.write({
    target: { workspaceId, qaCaseId },
    context: {
      kind: QA_TC_CONTEXT_KIND,
      workspaceId,
      qaCaseId,
      userId: request.userId,
      actorKind: QaTcActorKind.agent,
    },
    write: (document) => writeAgentUpdate(services, request, document),
  });
  const saved = await tenant.qaTcWorkbook.findFirstOrThrow({
    where: { qaCaseId },
    select: { version: true },
  });
  return { version: saved.version, changed: true };
}

function writeAgentUpdate(
  services: AgentSaveServices,
  request: AgentRequest,
  document: Y.Doc,
): boolean {
  const { qaCaseId } = request.params;
  const update = prepareAgentUpdate(document, request.input.operations);
  Y.applyUpdate(document, update, QaTcActorKind.agent);
  const name = qaTcCollabName(qaCaseId);
  services.store.changes.record(name, document, {
    userId: request.userId,
    actorKind: QaTcActorKind.agent,
    viaGrantId: request.viaGrantId,
    requestId: request.input.requestId,
  });
  services.store.addRequest(name, {
    requestId: request.input.requestId,
    userId: request.userId,
    viaGrantId: request.viaGrantId,
  });
  return true;
}

export async function saveAgentDraft(
  services: AgentSaveServices,
  request: { userId: string; params: QaTcWorkbookParam; input: unknown },
  options: { viaGrantId?: string | null },
): Promise<{ version: number; publish: () => void; changed: boolean }> {
  const scope = await services.access.scope(
    request.userId,
    request.params,
    true,
  );
  const input = parseQaTcAgentDraftInput(request.input);
  const result = await serial(request.params.qaCaseId, () =>
    applyAgent(
      services,
      {
        ...request,
        input,
        viaGrantId: options.viaGrantId ?? null,
      },
      scope.actor.workspaceId,
    ),
  );
  return {
    ...result,
    publish: () =>
      services.access.publish(
        scope,
        request.params.qaCaseId,
        SseOp.enum.updated,
      ),
  };
}
