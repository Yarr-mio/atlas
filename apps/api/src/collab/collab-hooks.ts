import type { Extension } from '@hocuspocus/server';
import {
  type CollabDenyReason,
  type CollabSignal,
  CollabSignalType,
  ErrorCode,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type {
  CollabContext,
  StoreTarget,
} from '@/modules/document/collab-context.ts';
import type { DocumentAccessService } from '@/modules/document/document-access.service.ts';
import type { DocumentContentService } from '@/modules/document/document-content.service.ts';
import type { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { pickPresenceColor, presenceUserOf } from '@/collab/presence.ts';
import { unsavedDocuments } from '@/collab/unsaved-documents.ts';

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

function targetOf(context: CollabContext): StoreTarget {
  const { workspaceId, projectId, documentId, documentType, fixedKind } =
    context;
  return {
    workspaceId,
    projectId,
    documentId,
    documentType,
    fixedKind: fixedKind ?? null,
  };
}

/** 업데이트를 보낸 사람을 모은다(L2). 서버가 낸 변경은 context에 사용자가 없다 */
function noteAuthor(
  store: DocumentStoreService,
  documentName: string,
  context: unknown,
): void {
  const { userId } = context as Partial<CollabContext>;
  if (userId) {
    store.noteAuthor(documentName, userId);
  }
}

function rejectedSignal(paths: string[]): string {
  const signal: CollabSignal = {
    type: CollabSignalType.enum.store_rejected,
    paths,
  };
  return JSON.stringify(signal);
}

type StoreHooks = Pick<
  Extension,
  | 'onChange'
  | 'onStoreDocument'
  | 'beforeUnloadDocument'
  | 'afterUnloadDocument'
>;

/** 작성자 모으기 · 저장 · 내리기 전 저장 · 내린 뒤 작성자 정리 */
function storeHooks(store: DocumentStoreService): StoreHooks {
  const unsaved = unsavedDocuments(store);
  return {
    onChange({ documentName, context }) {
      noteAuthor(store, documentName, context);
      return Promise.resolve();
    },
    async onStoreDocument({ document, lastContext }) {
      const target = targetOf(lastContext as CollabContext);
      const result = await unsaved.save(target, document);
      if (!result.ok) {
        document.broadcastStateless(rejectedSignal(result.paths));
      }
    },
    beforeUnloadDocument({ document }) {
      return unsaved.saveBeforeUnload(document);
    },
    afterUnloadDocument({ documentName }) {
      store.forgetAuthors(documentName);
      return Promise.resolve();
    },
  };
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
    /**
     * 사람 연결에만 이름표 색을 정해 내 접속자 정보를 보낸다. 웹은 이것을 awareness에 싣는다(C-13).
     * 에이전트는 웹소켓으로 붙지 않으므로 이 신호를 받지 않고 awareness에 나타나지 않는다(AG-9)
     */
    connected({ connection, documentName, instance }) {
      const context = connection.context as CollabContext;
      const others =
        instance.documents
          .get(documentName)
          ?.getConnections()
          .filter((other) => other !== connection)
          .map((other) => other.context as CollabContext) ?? [];
      const presenceColor = pickPresenceColor(context.userId, others);
      context.presenceColor = presenceColor;
      const signal: CollabSignal = {
        type: CollabSignalType.enum.presence_self,
        user: presenceUserOf({ ...context, presenceColor }),
      };
      connection.sendStateless(JSON.stringify(signal));
      return Promise.resolve();
    },
    async onLoadDocument({ document, context }) {
      await content.loadInto(
        targetOf(context as CollabContext),
        document,
        SERVER_ORIGIN,
      );
    },
    ...storeHooks(store),
  };
}
