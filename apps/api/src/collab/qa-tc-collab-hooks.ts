import type {
  Document,
  Extension,
  onAuthenticatePayload,
  onChangePayload,
  beforeSyncPayload,
  connectedPayload,
} from '@hocuspocus/server';
import {
  type CollabDenyReason,
  type CollabSignal,
  CollabSignalType,
  ErrorCode,
  QA_TC_COLLAB_PREFIX,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import { pickPresenceColor } from '@/collab/presence.ts';
import type { CollabContext } from '@/modules/document/collab-context.ts';
import {
  isQaTcContext,
  QA_TC_CONTEXT_KIND,
  type QaTcCollabAccess,
  type QaTcCollabContext,
  qaTcCaseIdOf,
} from '@/modules/qa-case/qa-tc-collab-access.ts';
import type { QaTcStoreService } from '@/modules/qa-case/qa-tc-store.service.ts';
import {
  type QaTcRejectedChanges,
  rejectedFallback,
} from '@/modules/qa-case/qa-tc-rejected.ts';
import { QaTcActorKind } from '@polaris/schema';
import { checkQaTcDoc } from '@polaris/doc-model';

export interface QaTcCollabServices {
  access: QaTcCollabAccess;
  store: QaTcStoreService;
  rejected?: QaTcRejectedChanges;
}

function captureRejected(
  qa: QaTcCollabServices,
  document: Document,
  context: QaTcCollabContext,
): void {
  if (checkQaTcDoc(document).ok || qa.store.isRecovering(document.name)) {
    return;
  }
  const baseline = qa.store.validBaseline(document.name);
  if (!baseline || !qa.rejected) {
    return;
  }
  qa.rejected.capture({
    target: { workspaceId: context.workspaceId, qaCaseId: context.qaCaseId },
    baseline,
    rejected: document,
    pending: qa.store.changes.list(document.name),
    fallback: rejectedFallback(
      context.userId,
      context.actorKind ?? QaTcActorKind.user,
    ),
  });
}

function denyReason(error: unknown): CollabDenyReason {
  return error instanceof AppError &&
    error.code === ErrorCode.AuthUnauthenticated
    ? 'unauthenticated'
    : 'not_found';
}

const CONTENT_REPLACED = JSON.stringify({
  type: CollabSignalType.enum.content_replaced,
} satisfies CollabSignal);

function rejectedSignal(paths: string[]): string {
  const signal: CollabSignal = {
    type: CollabSignalType.enum.store_rejected,
    paths,
  };
  return JSON.stringify(signal);
}

async function callHook(
  hooks: Extension,
  name: keyof Extension,
  payload: unknown,
): Promise<unknown> {
  // eslint-disable-next-line @typescript-eslint/unbound-method -- 아래에서 원래 확장 객체를 this로 호출
  const hook = hooks[name] as ((payload: unknown) => unknown) | undefined;
  return hook
    ? await ((value: unknown) => hook.call(hooks, value))(payload)
    : undefined;
}

async function authenticateQaTc(
  documents: Extension,
  qa: QaTcCollabServices,
  payload: onAuthenticatePayload,
): Promise<unknown> {
  const qaCaseId = qaTcCaseIdOf(payload.documentName);
  if (qaCaseId === null) {
    if (payload.documentName.startsWith(QA_TC_COLLAB_PREFIX)) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- Hocuspocus는 { reason }을 받는다
      throw { reason: 'not_found' };
    }
    return callHook(documents, 'onAuthenticate', payload);
  }
  try {
    const context = await qa.access.connect(
      payload.requestHeaders.get('cookie'),
      qaCaseId,
    );
    payload.connectionConfig.readOnly = context.readOnly;
    return context;
  } catch (error) {
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- Hocuspocus는 { reason }을 받는다
    throw { reason: denyReason(error) };
  }
}

function announcePresence(payload: connectedPayload): void {
  const context = payload.connection.context as QaTcCollabContext;
  const others =
    payload.instance.documents
      .get(payload.documentName)
      ?.getConnections()
      .filter((other) => other !== payload.connection)
      .map((other) => other.context as CollabContext) ?? [];
  const color = pickPresenceColor(context.userId, others);
  context.presenceColor = color;
  const signal: CollabSignal = {
    type: CollabSignalType.enum.presence_self,
    user: { id: context.userId, name: context.userName, color },
  };
  payload.connection.sendStateless(JSON.stringify(signal));
}
function lazyQaServices(
  resolveQa: () => QaTcCollabServices,
): QaTcCollabServices {
  return {
    get access() {
      return resolveQa().access;
    },
    get store() {
      return resolveQa().store;
    },
    get rejected() {
      return resolveQa().rejected;
    },
  };
}

const SYNC_STEP_2 = 1;
const SYNC_UPDATE = 2;

async function syncQaTc(
  documents: Extension,
  qa: QaTcCollabServices,
  payload: beforeSyncPayload,
): Promise<void> {
  if (!isQaTcContext(payload.context)) {
    await callHook(documents, 'beforeSync', payload);
    return;
  }
  if (
    (payload.type !== SYNC_STEP_2 && payload.type !== SYNC_UPDATE) ||
    payload.connection.readOnly ||
    !qa.rejected
  ) {
    return;
  }
  const baseline = qa.store.validBaseline(payload.documentName);
  if (!baseline) {
    return;
  }
  const candidate = qa.rejected.candidate(baseline, payload.payload);
  try {
    qa.rejected.capture({
      target: {
        workspaceId: payload.context.workspaceId,
        qaCaseId: payload.context.qaCaseId,
      },
      baseline,
      rejected: candidate,
      pending: [],
      fallback: rejectedFallback(
        payload.context.userId,
        payload.context.actorKind ?? QaTcActorKind.user,
      ),
    });
  } finally {
    candidate.destroy();
  }
}

async function changeQaTc(
  documents: Extension,
  qa: QaTcCollabServices,
  payload: onChangePayload,
): Promise<void> {
  if (!isQaTcContext(payload.context)) {
    await callHook(documents, 'onChange', payload);
    return;
  }
  if (qa.store.isRecovering(payload.document.name)) {
    return;
  }
  const pending = qa.store.changes.pendingCount(payload.document.name);
  if (payload.context.actorKind !== QaTcActorKind.agent) {
    qa.store.recordUserChange(payload.context, payload.document);
  }
  captureRejected(qa, payload.document, payload.context);
  const result = qa.store.recoverIfInvalid(
    payload.document.name,
    payload.document,
  );
  if (!result.ok) {
    qa.store.changes.dropSince(payload.document.name, pending);
    qa.store.changes.resetSnapshot(payload.document.name, payload.document);
    payload.document.broadcastStateless(rejectedSignal(result.paths));
    payload.document.broadcastStateless(CONTENT_REPLACED);
  }
}

export function withQaTcCollab(
  documents: Extension,
  resolveQa: () => QaTcCollabServices,
): Extension {
  const qa = lazyQaServices(resolveQa);
  const failed = new Map<string, QaTcCollabContext>();
  const contexts = new Map<string, QaTcCollabContext>();
  async function save(document: Document, context: QaTcCollabContext) {
    try {
      captureRejected(qa, document, context);
      const result = await qa.store.store(context, document);
      failed.delete(document.name);
      const notified = qa.store.takeRejected(document.name);
      if (!result.ok && !notified) {
        document.broadcastStateless(rejectedSignal(result.paths));
        document.broadcastStateless(CONTENT_REPLACED);
      }
    } catch (error) {
      failed.set(document.name, context);
      throw error;
    }
  }
  return {
    ...documents,
    onAuthenticate: (payload) => authenticateQaTc(documents, qa, payload),
    async connected(payload) {
      if (isQaTcContext(payload.connection.context)) {
        announcePresence(payload);
      } else {
        await callHook(documents, 'connected', payload);
      }
    },
    async onLoadDocument(payload) {
      if (isQaTcContext(payload.context)) {
        contexts.set(payload.documentName, payload.context);
        await qa.store.loadInto(payload.context, payload.document);
      } else {
        await callHook(documents, 'onLoadDocument', payload);
      }
    },
    onChange: (payload) => changeQaTc(documents, qa, payload),
    beforeSync: (payload) => syncQaTc(documents, qa, payload),
    async onStoreDocument(payload) {
      const context = isQaTcContext(payload.lastContext)
        ? payload.lastContext
        : contexts.get(payload.document.name);
      if (!context) {
        await callHook(documents, 'onStoreDocument', payload);
        return;
      }
      await save(payload.document, context);
    },
    ...unloadHooks(documents, qa, { failed, contexts }, save),
  };
}

function unloadHooks(
  documents: Extension,
  qa: QaTcCollabServices,
  tracked: {
    failed: Map<string, QaTcCollabContext>;
    contexts: Map<string, QaTcCollabContext>;
  },
  save: (document: Document, context: QaTcCollabContext) => Promise<void>,
): Extension {
  const { failed, contexts } = tracked;
  return {
    async beforeUnloadDocument(payload) {
      const context = failed.get(payload.document.name);
      if (context) {
        await save(payload.document, context);
        return;
      }
      if (qaTcCaseIdOf(payload.document.name) === null) {
        await callHook(documents, 'beforeUnloadDocument', payload);
      }
    },
    async afterUnloadDocument(payload) {
      if (qaTcCaseIdOf(payload.documentName) !== null) {
        qa.store.forget(payload.documentName);
        failed.delete(payload.documentName);
        contexts.delete(payload.documentName);
        return;
      }
      await callHook(documents, 'afterUnloadDocument', payload);
    },
  };
}

export { QA_TC_CONTEXT_KIND };
