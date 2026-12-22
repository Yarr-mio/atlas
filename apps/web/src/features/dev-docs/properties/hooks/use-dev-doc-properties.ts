import type {
  DevDocProperties,
  UpdateDevDocPropertiesInput,
} from '@polaris/schema';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { propertiesApi } from '@/features/dev-docs/properties/api/api';
import { addTag, tagProblem } from '@/features/dev-docs/properties/lib/tags';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { serialMutation } from '@/shared/query/serial-mutation';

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

/**
 * 자유 속성 저장. 패널에 바로 반영하고(낙관적) 마지막 응답으로 맞춘다. 태그는 통째로 저장하므로
 * 그려진 값이 아니라 방금 반영한 값에서 고친다(이어서 바꿔도 앞의 태그가 빠지지 않는다). 트리(상태 필터)는 다시 읽고, 실패하면 속성도 다시 읽는다
 */
export function useUpdateDevDocProperties(target: DocTarget) {
  const client = useQueryClient();
  const invalidate = useInvalidate();
  const queryKey = propertiesKey(target);
  const serial = serialMutation(client, queryKey);
  const save = useMutation({
    ...serial.options,
    mutationFn: (input: UpdateDevDocPropertiesInput) =>
      propertiesApi.update(
        target.ws,
        target.projectKey,
        target.devDocId,
        input,
      ),
    onMutate: async (input) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData<DevDocProperties>(
        queryKey,
        (current) => current && { ...current, ...input },
      );
    },
    onError: () => client.invalidateQueries({ queryKey }),
    onSuccess: (properties) => {
      if (serial.isLast()) {
        client.setQueryData(queryKey, properties);
      }
      invalidate(wsKeys.devDocTree(target.ws, target.projectKey));
    },
  });
  const latestTags = () =>
    client.getQueryData<DevDocProperties>(queryKey)?.tags ?? [];
  const saveTags = (tags: readonly string[], next: string[]) => {
    if (next.length !== tags.length) {
      save.mutate({ tags: next });
    }
  };
  return {
    changeStatus: (status: DevDocProperties['status']) =>
      save.mutate({ status }),
    /** 서버가 거절할 태그는 보내지 않고 이유를 돌려준다(통째로 저장해 이어서 더한 태그까지 거절된다) */
    addTag: (text: string): string | null => {
      const tags = latestTags();
      const problem = tagProblem(tags, text);
      if (problem === null) {
        saveTags(tags, addTag(tags, text));
      }
      return problem;
    },
    removeTag: (tag: string) => {
      const tags = latestTags();
      saveTags(
        tags,
        tags.filter((item) => item !== tag),
      );
    },
  };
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
