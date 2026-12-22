import type { QaCase } from '@polaris/schema';
import { useQueries } from '@tanstack/react-query';
import { qaTcWorkbookApi } from '@/features/qa/api/tc-workbook';
import { qaTcWorkbookKey } from '@/features/qa/hooks/use-qa-tc-workbook';
import { tcCountOf } from '@/features/qa/lib/tc-count';
import { isNotFound } from '@/shared/api-client';

/** 목록 TC 수이며 통합 문서 캐시와 키를 나눔 */
export function qaTcCountKey(ws: string, projectId: string, qaCaseId: string) {
  return [...qaTcWorkbookKey(ws, projectId, qaCaseId), 'count'] as const;
}

async function readTcCount(
  ws: string,
  projectKey: string,
  qaCaseId: string,
): Promise<number> {
  try {
    const workbook = await qaTcWorkbookApi.get(ws, projectKey, qaCaseId);
    return tcCountOf(workbook.content);
  } catch (cause) {
    if (isNotFound(cause)) {
      return 0;
    }
    throw cause;
  }
}

/** 목록 행마다 TC 통합 문서 행 수이며 문서가 없으면 0 */
export function useQaTcCounts(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  items: readonly QaCase[],
) {
  return useQueries({
    queries: items.map((item) => ({
      queryKey: qaTcCountKey(ws, projectId ?? '', item.id),
      queryFn: () => readTcCount(ws, projectKey, item.id),
      enabled: projectId !== undefined,
    })),
  });
}
