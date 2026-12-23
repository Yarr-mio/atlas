import { DEV_DOC_DOCUMENT_TYPE } from '@polaris/schema';
import type * as Y from 'yjs';
import type { Database } from '@/infra/prisma/index.ts';
import {
  FIXED_KIND_SELECT,
  fixedKindOf,
} from '@/modules/document/fixed-kind.ts';
import type { LiveDocuments } from '@/modules/document/live-documents.ts';

export interface LinkSources {
  workspaceId: string;
  projectId: string;
  userId: string;
  /** 고칠 링크: 대상 파일명과, 항목 이름을 바꿀 때는 `#` 뒤 이름 */
  link: { targetName: string; heading?: string };
  write: (doc: Y.Doc) => void;
}

/**
 * 그 링크가 든 본문을 모두 write로 고친다. 열린 문서는 협업 서버로 고쳐 편집 중인 사람에게 바로 보이고,
 * 고친 본문은 저장되며 링크 투영도 다시 쓰인다. 고친 본문 수를 돌려준다
 */
export async function rewriteLinkSources(
  db: Database,
  live: LiveDocuments,
  { workspaceId, projectId, userId, link, write }: LinkSources,
): Promise<number> {
  const sources = await db.tenant(workspaceId).devDocLink.findMany({
    where: { ...link, source: { projectId } },
    select: {
      sourceDocumentId: true,
      source: { select: FIXED_KIND_SELECT },
    },
    distinct: ['sourceDocumentId'],
  });
  for (const { sourceDocumentId, source } of sources) {
    await live.replace({
      target: {
        workspaceId,
        projectId,
        documentId: sourceDocumentId,
        documentType: DEV_DOC_DOCUMENT_TYPE,
        fixedKind: fixedKindOf(source),
      },
      userId,
      keepUndo: true,
      write,
    });
  }
  return sources.length;
}
