import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { Document, Hocuspocus } from '@hocuspocus/server';
import { type CollabSignal, CollabSignalType } from '@polaris/schema';
import * as Y from 'yjs';
import { CollabServer } from '@/collab/collab.server.ts';
import {
  DocumentStoreService,
  type StoreResult,
} from '@/modules/document/document-store.service.ts';
import {
  type ContentReplacement,
  LiveDocuments,
  type OpenDocument,
} from '@/modules/document/live-documents.ts';

/** Hocuspocus가 저장 지연에 붙이는 이름 앞부분 */
const STORE_DEBOUNCE_PREFIX = 'onStoreDocument-';

const CONTENT_REPLACED: CollabSignal = {
  type: CollabSignalType.enum.content_replaced,
};

/** 열린 문서에 쓰고 저장한다. 저장이 실패하면 이 변경만 되돌린다(그 사이 다른 사람의 편집은 남는다) */
async function writeAndStore(
  document: Document,
  store: DocumentStoreService,
  { target, userId, write, record, keepUndo = false }: ContentReplacement,
): Promise<StoreResult> {
  // connection.transact와 같은 origin. 되돌릴 변경을 가려내려고 직접 만든다
  const origin = { source: 'local', context: { ...target, userId } } as const;
  const undo = new Y.UndoManager(document, {
    trackedOrigins: new Set([origin]),
  });
  try {
    document.transact(() => write(document), origin);
    if (!keepUndo) {
      document.broadcastStateless(JSON.stringify(CONTENT_REPLACED));
    }
    const result = await store.store(target, document, record);
    if (!result.ok) {
      undo.undo();
    }
    return result;
  } catch (error) {
    undo.undo();
    throw error;
  } finally {
    undo.destroy();
  }
}

/**
 * 문서를 열어(이미 열려 있으면 그 문서에) 서버 변경을 쓰고, 편집 세션들에 실행 취소 스택을 비우라고 알린 뒤 저장한다.
 * 직접 연결이 문서를 붙잡고 있어 저장이 끝나기 전에 내려가지 않는다.
 * 같은 문서의 다른 저장 · 교체와 겹치지 않게 저장 잠금 안에서 한다(실패해 되돌릴 내용이 다른 저장에 섞이지 않는다)
 */
export async function replaceContent(
  hocuspocus: Hocuspocus,
  store: DocumentStoreService,
  replacement: ContentReplacement,
): Promise<StoreResult> {
  const { target, userId } = replacement;
  const connection = await hocuspocus.openDirectConnection(target.documentId, {
    ...target,
    userId,
  });
  try {
    const { document } = connection;
    if (!document) {
      throw new Error(`문서 ${target.documentId} 연결이 닫혔습니다`);
    }
    return await document.saveMutex.runExclusive(() =>
      writeAndStore(document, store, replacement),
    );
  } finally {
    await connection.disconnect();
  }
}

/** 열린 문서와, 저장(onStoreDocument)이 밀려 있거나 도는 중인지 */
export function openDocument(
  hocuspocus: Hocuspocus,
  documentId: string,
): OpenDocument | null {
  const doc = hocuspocus.documents.get(documentId);
  if (!doc) {
    return null;
  }
  const storeId = `${STORE_DEBOUNCE_PREFIX}${documentId}`;
  return {
    doc,
    saving:
      hocuspocus.debouncer.isDebounced(storeId) ||
      hocuspocus.debouncer.isCurrentlyExecuting(storeId) ||
      doc.saveMutex.isLocked(),
  };
}

/** 문서 내용 갈아 끼우기 포트(LiveDocuments)에 협업 서버를 붙인다 */
@Injectable()
export class CollabReplacements
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly collab: CollabServer;
  private readonly store: DocumentStoreService;
  private readonly live: LiveDocuments;
  private detach = (): void => {};

  constructor(
    @Inject(CollabServer) collab: CollabServer,
    @Inject(DocumentStoreService) store: DocumentStoreService,
    @Inject(LiveDocuments) live: LiveDocuments,
  ) {
    this.collab = collab;
    this.store = store;
    this.live = live;
  }

  onApplicationBootstrap(): void {
    const { hocuspocus } = this.collab;
    this.detach = this.live.attach({
      replace: (replacement) =>
        replaceContent(hocuspocus, this.store, replacement),
      open: (documentId) => openDocument(hocuspocus, documentId),
    });
  }

  onModuleDestroy(): void {
    this.detach();
  }
}
