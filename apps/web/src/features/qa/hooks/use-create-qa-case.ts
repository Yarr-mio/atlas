import type { CreateQaCaseInput } from '@polaris/schema';
import { useMutation } from '@tanstack/react-query';
import { qaCaseApi } from '@/features/qa/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/** QA 건을 만들고 그 프로젝트 목록을 다시 읽는다 */
export function useCreateQaCase(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: CreateQaCaseInput) =>
      qaCaseApi.create(ws, projectKey, input),
    onSuccess: () => {
      if (projectId !== undefined) {
        invalidate(wsKeys.qaCases(ws, projectId));
      }
    },
  });
}
