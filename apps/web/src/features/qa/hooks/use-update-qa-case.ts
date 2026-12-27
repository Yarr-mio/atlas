import type { UpdateQaCaseInput } from '@polaris/schema';
import { useMutation } from '@tanstack/react-query';
import { qaCaseApi } from '@/features/qa/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/** QA 건을 수정하고 목록과 상세를 다시 읽음 */
export function useUpdateQaCase(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  qaCaseId: string,
) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: UpdateQaCaseInput) =>
      qaCaseApi.update(ws, projectKey, qaCaseId, input),
    onSuccess: () => {
      if (projectId !== undefined) {
        invalidate(wsKeys.qaCases(ws, projectId));
      }
    },
  });
}
