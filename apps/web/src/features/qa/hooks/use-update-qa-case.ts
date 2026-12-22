import type { QaCaseStatus } from '@polaris/schema';
import { useMutation } from '@tanstack/react-query';
import { qaCaseApi } from '@/features/qa/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/** QA 건 진행 상태를 바꾸고 목록과 상세를 다시 읽음 */
export function useUpdateQaCaseStatus(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  qaCaseId: string,
) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (status: QaCaseStatus) =>
      qaCaseApi.update(ws, projectKey, qaCaseId, { status }),
    onSuccess: () => {
      if (projectId !== undefined) {
        invalidate(wsKeys.qaCases(ws, projectId));
      }
    },
  });
}
