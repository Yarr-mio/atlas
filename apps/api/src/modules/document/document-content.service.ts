import { Inject, Injectable } from '@nestjs/common';
import { ensureSchemaVersion } from '@polaris/doc-model';
import * as Y from 'yjs';
import { Database } from '@/infra/prisma/index.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { DocumentSeedService } from '@/modules/document/document-seed.service.ts';

/** document_content 읽기(문서를 메모리에 올릴 때) */
@Injectable()
export class DocumentContentService {
  private readonly db: Database;
  private readonly seed: DocumentSeedService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(DocumentSeedService) seed: DocumentSeedService,
  ) {
    this.db = db;
    this.seed = seed;
  }

  /** 저장된 Y.Doc 상태. 한 번도 저장하지 않은 문서면 null */
  async load(target: StoreTarget): Promise<Uint8Array | null> {
    const row = await this.db
      .tenant(target.workspaceId)
      .documentContent.findUnique({
        where: { documentId: target.documentId },
        select: { state: true },
      });
    return row?.state ?? null;
  }

  /** 저장된 상태를 document에 올리고 구조 버전 · 빈 문서 틀(C21)을 채운다. 서버 변경은 origin으로 낸다 */
  async loadInto(
    target: StoreTarget,
    document: Y.Doc,
    origin: unknown,
  ): Promise<void> {
    const state = await this.load(target);
    if (state) {
      Y.applyUpdate(document, state, origin);
    }
    ensureSchemaVersion(document, origin);
    await this.seed.seed(target, document, origin, state === null);
  }
}
