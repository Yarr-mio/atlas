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
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import {
  DocumentStoreService,
  type StoreResult,
} from '@/modules/document/document-store.service.ts';
import {
  type ContentReplacement,
  LiveDocuments,
} from '@/modules/document/live-documents.ts';

const CONTENT_REPLACED: CollabSignal = {
  type: CollabSignalType.enum.content_replaced,
};

/** 열린 문서에 쓰고 저장한다. 저장이 실패하면 이 변경만 되돌린다(그 사이 다른 사람의 편집은 남는다) */
async function writeAndStore(
  document: Document,
  store: DocumentStoreService,
  { target, userId, write, record, meta, keepUndo = false }: ContentReplacement,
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
    const result = await store.store(target, document, record, meta);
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

/**
 * 저장 지연을 기다리는 편집을 지금 저장한다. 도는 저장이 있으면 저장 잠금에서 끝나기를 기다린 뒤 본다.
 * 밀려 있던 저장 차례는 그대로 두어 이 뒤에 들어온 편집도 저장된다
 */
export async function savePending(
  hocuspocus: Hocuspocus,
  store: DocumentStoreService,
  target: StoreTarget,
): Promise<StoreResult> {
  const { documentId } = target;
  const document = hocuspocus.documents.get(documentId);
  if (!document) {
    return { ok: true };
  }
  return document.saveMutex.runExclusive(() =>
    store.hasUnsavedEdits(documentId)
      ? store.store(target, document)
      : { ok: true },
  );
}

/** 문서 내용 갈아 끼우기 · 지금 저장 포트(LiveDocuments)에 협업 서버를 붙인다 */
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
      open: (documentId) => hocuspocus.documents.get(documentId) ?? null,
      savePending: (target) => savePending(hocuspocus, this.store, target),
    });
  }

  onModuleDestroy(): void {
    this.detach();
  }
}
