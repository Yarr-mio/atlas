import type { CreateCommonDevDocInput } from '@polaris/schema';
import { useMutation } from '@tanstack/react-query';
import { commonDevDocApi } from '@/features/dev-docs/common/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/** 공통 자유 문서 만들기. 만들면 트리 · 머리를 다시 읽는다 */
export function useCreateCommonDoc(ws: string, projectKey: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: CreateCommonDevDocInput) =>
      commonDevDocApi.create(ws, projectKey, input),
    onSuccess: () => invalidate(wsKeys.devDocs(ws)),
  });
}
