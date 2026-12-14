import type { Extension } from '@hocuspocus/server';
import { ensureSchemaVersion } from '@polaris/doc-model';
import {
  type CollabDenyReason,
  type CollabSignal,
  CollabSignalType,
  ErrorCode,
} from '@polaris/schema';
import * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import type { CollabContext } from '@/modules/document/collab-context.ts';
import type { DocumentAccessService } from '@/modules/document/document-access.service.ts';
import type { DocumentContentService } from '@/modules/document/document-content.service.ts';
import type { DocumentStoreService } from '@/modules/document/document-store.service.ts';

/** 서버가 문서에 낸 변경의 origin(구조 버전 적기 등) */
const SERVER_ORIGIN = 'server';

export interface CollabServices {
  access: DocumentAccessService;
  content: DocumentContentService;
  store: DocumentStoreService;
}

function denyReason(error: unknown): CollabDenyReason {
  return error instanceof AppError &&
    error.code === ErrorCode.AuthUnauthenticated
    ? 'unauthenticated'
    : 'not_found';
}

function targetOf(context: CollabContext) {
  const { workspaceId, projectId, documentId, documentType } = context;
  return { workspaceId, projectId, documentId, documentType };
}

/** Hocuspocus 훅 → 문서 모듈 서비스(어댑터는 서비스만 부른다, F-3) */
export function collabHooks({
  access,
  content,
  store,
}: CollabServices): Extension {
  return {
    async onAuthenticate({ requestHeaders, documentName, connectionConfig }) {
      try {
        const context = await access.connect(
          requestHeaders.get('cookie'),
          documentName,
        );
        connectionConfig.readOnly = context.readOnly;
        return context;
      } catch (error) {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- Hocuspocus는 { reason }을 받아 permission-denied 메시지로 보낸다
        throw { reason: denyReason(error) };
      }
    },
    async onLoadDocument({ document, context }) {
      const state = await content.load(targetOf(context as CollabContext));
      if (state) {
        Y.applyUpdate(document, state, SERVER_ORIGIN);
      }
      ensureSchemaVersion(document, SERVER_ORIGIN);
    },
    async onStoreDocument({ document, lastContext }) {
      const result = await store.store(
        targetOf(lastContext as CollabContext),
        document,
      );
      if (!result.ok) {
        const signal: CollabSignal = {
          type: CollabSignalType.enum.store_rejected,
          paths: result.paths,
        };
        document.broadcastStateless(JSON.stringify(signal));
      }
    },
  };
}
