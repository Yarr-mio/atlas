import { DEV_DOC_DOCUMENT_TYPE } from '@polaris/schema';
import type * as Y from 'yjs';
import type { Database } from '@/infra/prisma/index.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import {
  FIXED_KIND_SELECT,
  fixedKindOf,
} from '@/modules/document/fixed-kind.ts';
import type {
  ContentReplacement,
  LiveDocuments,
} from '@/modules/document/live-documents.ts';

export interface LinkSources {
  workspaceId: string;
  projectId: string;
  userId: string;
  /** 고칠 링크: 대상 파일명과, 항목 이름을 바꿀 때는 `#` 뒤 이름들 */
  link: { targetName: string; heading?: { in: string[] } };
  write: (doc: Y.Doc) => void;
}

/** 본문 하나를 고친다. 저장이 거부된 것도 실패다(교체는 되돌려져 옛 링크가 남는다) */
async function rewriteSource(
  live: LiveDocuments,
  replacement: ContentReplacement,
): Promise<void> {
  const result = await live.replace(replacement);
  if (!result.ok) {
    throw new Error(
      `문서 ${replacement.target.documentId} 저장 거부: ${result.paths.join(', ')}`,
    );
  }
}

/**
 * 그 링크가 든 본문을 모두 write로 고친다. 열린 문서는 협업 서버로 고쳐 편집 중인 사람에게 바로 보이고,
 * 고친 본문은 저장되며 링크 투영도 다시 쓰인다. 고친 본문 수를 돌려준다.
 * 하나가 실패해도 나머지는 고치고, 끝에 던져 부른 쪽이 옛 이름을 남기게 한다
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
  const failures: unknown[] = [];
  for (const { sourceDocumentId, source } of sources) {
    const target: StoreTarget = {
      workspaceId,
      projectId,
      documentId: sourceDocumentId,
      documentType: DEV_DOC_DOCUMENT_TYPE,
      fixedKind: fixedKindOf(source),
    };
    try {
      await rewriteSource(live, { target, userId, keepUndo: true, write });
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length > 0) {
    throw new AggregateError(
      failures,
      `링크를 고치지 못한 본문 ${failures.length}개`,
    );
  }
  return sources.length;
}
