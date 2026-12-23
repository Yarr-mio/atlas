import type { CreateLabelInput } from '@polaris/schema';
import { useMutation } from '@tanstack/react-query';
import { detailApi } from '@/features/issues/detail/api/detail-api';
import type { IssuesParams } from '@/features/issues/lib/links';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/** 라벨 줄의 새 라벨(이 프로젝트). 만들면 라벨 목록을 다시 읽는다 */
export function useNewLabel(target: IssuesParams) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: CreateLabelInput) =>
      detailApi.createLabel(target, input),
    onSettled: () => invalidate(wsKeys.labels(target.ws, target.projectKey)),
  });
}
