import type { CreateIssueInput } from '@polaris/schema';
import { useMutation, useQuery } from '@tanstack/react-query';
import { issueApi } from '@/features/issues/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

const PARENT_OPTIONS = 'parent-options';

export function useIssue(ws: string, projectKey: string, number: number) {
  return useQuery({
    queryKey: wsKeys.issue(ws, projectKey, number),
    queryFn: () => issueApi.get(ws, projectKey, number),
    retry: false,
  });
}

export function useLabels(ws: string, projectKey: string) {
  return useQuery({
    queryKey: wsKeys.labels(ws, projectKey),
    queryFn: () => issueApi.labels(ws, projectKey),
  });
}

/** 새 이슈 창의 상위 이슈 후보: 상위가 없는 이슈만 */
export function useParentOptions(ws: string, projectKey: string) {
  return useQuery({
    queryKey: wsKeys.issueList(ws, projectKey, PARENT_OPTIONS),
    queryFn: () => issueApi.parentOptions(ws, projectKey),
    select: (list) => list.items.filter((issue) => issue.parent === null),
  });
}

export function useCreateIssue(ws: string, projectKey: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: CreateIssueInput) =>
      issueApi.create(ws, projectKey, input),
    onSuccess: () => invalidate(wsKeys.issues(ws)),
  });
}
