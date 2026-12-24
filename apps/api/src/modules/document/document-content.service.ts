import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { checkDocument, ensureSchemaVersion } from '@polaris/doc-model';
import { type DocumentContent, ErrorCode, PlanningKind } from '@polaris/schema';
import * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { DocumentSeedService } from '@/modules/document/document-seed.service.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';

const INITIAL_SEED_ORIGIN = 'initial-seed';

/** document_content 읽기(문서를 메모리에 올릴 때) */
@Injectable()
export class DocumentContentService {
  private readonly db: Database;
  private readonly seed: DocumentSeedService;
  private readonly store: DocumentStoreService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(DocumentSeedService) seed: DocumentSeedService,
    @Inject(DocumentStoreService) store: DocumentStoreService,
  ) {
    this.db = db;
    this.seed = seed;
    this.store = store;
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
    if (await this.seed.seed(target, document, origin, state === null)) {
      await this.saveSeeded(target, document);
    }
  }

  /** 저장 상태가 없는 기획 문서에 첫 틀을 채워 저장하고 JSON을 반환한다 */
  async ensureInitialPlanningContent(
    target: StoreTarget,
  ): Promise<DocumentContent | null> {
    const kind = PlanningKind.safeParse(target.documentType);
    if (!kind.success) {
      return null;
    }
    const doc = new Y.Doc();
    try {
      const state = await this.load(target);
      if (state !== null) {
        Y.applyUpdate(doc, state);
      } else {
        ensureSchemaVersion(doc, INITIAL_SEED_ORIGIN);
        await this.seed.seed(target, doc, INITIAL_SEED_ORIGIN, true);
        await this.saveSeeded(target, doc);
      }
      const checked = checkDocument(doc, kind.data);
      return checked.ok ? checked.content : null;
    } finally {
      doc.destroy();
    }
  }

  /**
   * 불러오며 채운 템플릿은 Hocuspocus가 저장하지 않고(onUpdate가 불러오기 뒤에 붙음) 연결이 없으면 문서를 내린다.
   * 그대로 두면 다시 불러올 때 또 채워 열려 있던 탭의 템플릿과 합쳐지므로 그 자리에서 저장한다
   */
  private async saveSeeded(target: StoreTarget, document: Y.Doc) {
    const result = await this.store.store(target, document);
    if (!result.ok) {
      throw new AppError(
        ErrorCode.ServerInternal,
        HttpStatus.INTERNAL_SERVER_ERROR,
        `문서 ${target.documentId} 첫 틀 저장 실패`,
      );
    }
  }
}
