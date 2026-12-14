import { Inject, Injectable } from '@nestjs/common';
import { Database } from '@/infra/prisma/index.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';

/** document_content 읽기(문서를 메모리에 올릴 때) */
@Injectable()
export class DocumentContentService {
  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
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
}
