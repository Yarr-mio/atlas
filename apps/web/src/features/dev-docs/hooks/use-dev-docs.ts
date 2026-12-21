import type { CreateDevBranchInput, CreateDevDocInput } from '@polaris/schema';
import { useMutation, useQuery } from '@tanstack/react-query';
import { devDocApi, repositoryApi } from '@/features/dev-docs/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/** 프로젝트에 연결한 레포(등록 순) */
export function useRepositories(ws: string, projectKey: string) {
  return useQuery({
    queryKey: wsKeys.repositoryList(ws, projectKey),
    queryFn: () => repositoryApi.list(ws, projectKey),
  });
}

/** 사이드바 `Area=개발` 트리 */
export function useDevDocTree(ws: string, projectKey: string) {
  return useQuery({
    queryKey: wsKeys.devDocTree(ws, projectKey),
    queryFn: () => devDocApi.tree(ws, projectKey),
  });
}

/** 문서 머리(경로 · 레포 줄 · 버전별 document id) */
export function useDevDocHead(
  ws: string,
  projectKey: string,
  devDocId: string,
) {
  return useQuery({
    queryKey: wsKeys.devDocHead(ws, projectKey, devDocId),
    queryFn: () => devDocApi.head(ws, projectKey, devDocId),
  });
}

/** 트리 · 머리를 다시 읽는다(SSE dev_doc와 같은 범위) */
function useInvalidateDevDocs(ws: string) {
  const invalidate = useInvalidate();
  return () => invalidate(wsKeys.devDocs(ws));
}

export function useCreateDevDoc(ws: string, projectKey: string) {
  const onSuccess = useInvalidateDevDocs(ws);
  return useMutation({
    mutationFn: (input: CreateDevDocInput) =>
      devDocApi.create(ws, projectKey, input),
    onSuccess,
  });
}

export function useCreateDevBranch(ws: string, projectKey: string) {
  const onSuccess = useInvalidateDevDocs(ws);
  return useMutation({
    mutationFn: (input: CreateDevBranchInput) =>
      devDocApi.createBranch(ws, projectKey, input),
    onSuccess,
  });
}

/** 레포를 바꾸면 레포 목록과 트리(레포 머리 · 폴더 레포)를 함께 다시 읽는다 */
export function useInvalidateRepositories(ws: string) {
  const invalidate = useInvalidate();
  return () => {
    invalidate(wsKeys.repositories(ws));
    invalidate(wsKeys.devDocs(ws));
  };
}
