import { projectQaTc } from '@polaris/doc-model';
import { QaTcContent } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { storedQaTcDoc } from '@/modules/qa-case/qa-tc-state.ts';

export interface CachedTcWorkbook {
  readonly seq: number;
  readonly content: ReturnType<typeof QaTcContent.parse>;
}

/** 목록 변환 1회 동안 qaCaseId별 TC 통합 문서(Y.Doc) 디코딩 결과를 재사용한다 */
export type QaTcWorkbookCache = Map<string, CachedTcWorkbook | null>;

type CacheTx = Pick<TenantClient, 'qaCase' | 'qaTcWorkbook'>;

export async function loadCachedTcWorkbook(
  tx: CacheTx,
  projectId: string,
  qaCaseId: string,
  cache?: QaTcWorkbookCache,
): Promise<CachedTcWorkbook | null> {
  if (cache?.has(qaCaseId)) {
    return cache.get(qaCaseId) ?? null;
  }
  const qaCase = await tx.qaCase.findFirst({
    where: { id: qaCaseId, projectId },
    select: { seq: true },
  });
  const workbook = await tx.qaTcWorkbook.findFirst({
    where: { qaCaseId },
  });
  const entry =
    qaCase && workbook
      ? {
          seq: qaCase.seq,
          content: QaTcContent.parse(projectQaTc(storedQaTcDoc(workbook))),
        }
      : null;
  cache?.set(qaCaseId, entry);
  return entry;
}
