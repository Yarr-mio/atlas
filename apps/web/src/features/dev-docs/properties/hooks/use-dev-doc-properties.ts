import type { UpdateDevDocPropertiesInput } from '@polaris/schema';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { propertiesApi } from '@/features/dev-docs/properties/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

interface DocTarget {
  ws: string;
  projectKey: string;
  devDocId: string;
}

/** 개발 문서 쿼리 아래에 둬서 SSE dev_doc가 무효화한다 */
function propertiesKey({ ws, projectKey, devDocId }: DocTarget) {
  return [...wsKeys.devDocs(ws), projectKey, 'properties', devDocId] as const;
}

/** 이 문서를 이은 이슈. 이슈 쿼리 아래라 SSE issue(연결이 바뀌면 옴)가 무효화한다 */
export function useLinkedIssues({ ws, projectKey, devDocId }: DocTarget) {
  return useQuery({
    queryKey: [...wsKeys.issues(ws), projectKey, 'dev-doc', devDocId] as const,
    queryFn: () => propertiesApi.issues(ws, projectKey, devDocId),
  });
}

export function useDevDocProperties(target: DocTarget) {
  return useQuery({
    queryKey: propertiesKey(target),
    queryFn: () =>
      propertiesApi.get(target.ws, target.projectKey, target.devDocId),
  });
}

/** 자유 속성 저장. 응답으로 패널을 바꾸고 트리(상태 필터)는 다시 읽는다 */
export function useUpdateDevDocProperties(target: DocTarget) {
  const client = useQueryClient();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: UpdateDevDocPropertiesInput) =>
      propertiesApi.update(
        target.ws,
        target.projectKey,
        target.devDocId,
        input,
      ),
    onSuccess: (properties) => {
      client.setQueryData(propertiesKey(target), properties);
      invalidate(wsKeys.devDocTree(target.ws, target.projectKey));
    },
  });
}

/** 공통 문서 담당 추가 · 빼기(D-15, 속성 패널에서만) */
export function useDevDocAssignees(target: DocTarget) {
  const invalidate = useInvalidate();
  const onSettled = () => invalidate(wsKeys.devDocs(target.ws));
  const add = useMutation({
    mutationFn: (userId: string) =>
      propertiesApi.addAssignee(
        target.ws,
        target.projectKey,
        target.devDocId,
        userId,
      ),
    onSettled,
  });
  const remove = useMutation({
    mutationFn: (userId: string) =>
      propertiesApi.removeAssignee(
        target.ws,
        target.projectKey,
        target.devDocId,
        userId,
      ),
    onSettled,
  });
  return { add, remove };
}
