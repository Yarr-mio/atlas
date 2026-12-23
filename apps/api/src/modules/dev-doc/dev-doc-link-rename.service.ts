import { Inject, Injectable } from '@nestjs/common';
import { renameWikilinks } from '@polaris/doc-model';
import { DEV_DOC_DOCUMENT_TYPE } from '@polaris/schema';
import { Database } from '@/infra/prisma/index.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';

export interface LinkRename {
  workspaceId: string;
  projectId: string;
  userId: string;
  /** 바뀌기 전 · 뒤 파일명 */
  from: string;
  to: string;
}

/**
 * 문서 이름이 바뀌면 그 문서를 링크한 본문(사람용 · AI용 모두)의 `[[옛 파일명…]]`을 새 파일명으로 고친다(D-5).
 * 열린 문서는 협업 서버로 고쳐 편집 중인 사람에게 바로 보이고, 고친 본문은 저장되며 링크 투영도 다시 쓰인다.
 * 휴지통에 있는 본문도 고쳐, 되살렸을 때 링크가 끊기지 않게 한다
 */
@Injectable()
export class DevDocLinkRenameService {
  private readonly db: Database;
  private readonly live: LiveDocuments;

  constructor(
    @Inject(Database) db: Database,
    @Inject(LiveDocuments) live: LiveDocuments,
  ) {
    this.db = db;
    this.live = live;
  }

  /** 고친 본문 수 */
  async rewrite({
    workspaceId,
    projectId,
    userId,
    from,
    to,
  }: LinkRename): Promise<number> {
    if (from === to) {
      return 0;
    }
    const sources = await this.db.tenant(workspaceId).devDocLink.findMany({
      where: { targetName: from, source: { projectId } },
      select: { sourceDocumentId: true },
      distinct: ['sourceDocumentId'],
    });
    for (const { sourceDocumentId } of sources) {
      await this.live.replace({
        target: {
          workspaceId,
          projectId,
          documentId: sourceDocumentId,
          documentType: DEV_DOC_DOCUMENT_TYPE,
        },
        userId,
        keepUndo: true,
        write: (doc) => renameWikilinks(doc, from, to),
      });
    }
    return sources.length;
  }
}
