import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { Hocuspocus } from '@hocuspocus/server';
import { type CollabSignal, CollabSignalType } from '@polaris/schema';
import { CollabServer } from '@/collab/collab.server.ts';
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

/**
 * 문서를 열어(이미 열려 있으면 그 문서에) 서버 변경을 쓰고, 편집 세션들에 실행 취소 스택을 비우라고 알린 뒤 저장한다.
 * 직접 연결이 문서를 붙잡고 있어 저장이 끝나기 전에 내려가지 않는다
 */
export async function replaceContent(
  hocuspocus: Hocuspocus,
  store: DocumentStoreService,
  { target, userId, write, keepUndo = false }: ContentReplacement,
): Promise<StoreResult> {
  const connection = await hocuspocus.openDirectConnection(target.documentId, {
    ...target,
    userId,
  });
  try {
    await connection.transact(write);
    const document = connection.document;
    if (!document) {
      throw new Error(`문서 ${target.documentId} 연결이 닫혔습니다`);
    }
    if (!keepUndo) {
      document.broadcastStateless(JSON.stringify(CONTENT_REPLACED));
    }
    return await store.store(target, document);
  } finally {
    await connection.disconnect();
  }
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
    this.detach = this.live.attach((replacement) =>
      replaceContent(this.collab.hocuspocus, this.store, replacement),
    );
  }

  onModuleDestroy(): void {
    this.detach();
  }
}
