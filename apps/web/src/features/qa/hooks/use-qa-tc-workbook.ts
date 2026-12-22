import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qaTcWorkbookApi } from '@/features/qa/api/tc-workbook';
import { wsKeys } from '@/shared/query/keys';

export function qaTcWorkbookKey(
  ws: string,
  projectId: string,
  qaCaseId: string,
) {
  return [...wsKeys.qaCase(ws, projectId, qaCaseId), 'tc-workbook'] as const;
}

/** TC 통합 문서 조회, 없으면 404 */
export function useQaTcWorkbook(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  qaCaseId: string,
) {
  return useQuery({
    queryKey: qaTcWorkbookKey(ws, projectId ?? '', qaCaseId),
    queryFn: () => qaTcWorkbookApi.get(ws, projectKey, qaCaseId),
    enabled: projectId !== undefined,
  });
}

/** TC 통합 문서 생성 */
export function useCreateQaTcWorkbook(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  qaCaseId: string,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => qaTcWorkbookApi.create(ws, projectKey, qaCaseId),
    onSuccess: (workbook) => {
      client.setQueryData(
        qaTcWorkbookKey(ws, projectId ?? '', qaCaseId),
        workbook,
      );
      void client.invalidateQueries({
        queryKey: [...qaTcWorkbookKey(ws, projectId ?? '', qaCaseId), 'count'],
      });
    },
  });
}
