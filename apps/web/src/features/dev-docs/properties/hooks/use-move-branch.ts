import { useMutation } from '@tanstack/react-query';
import { propertiesApi } from '@/features/dev-docs/properties/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

interface BranchTarget {
  ws: string;
  projectKey: string;
  branchId: string;
}

/** 브랜치 폴더를 다른 레포로 옮긴다(D-7). 끝나면 트리 · 문서 머리 · 속성 · PR 줄을 다시 읽는다(SSE dev_doc과 같은 범위) */
export function useMoveBranch({ ws, projectKey, branchId }: BranchTarget) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (repositoryId: string) =>
      propertiesApi.moveBranch(ws, projectKey, branchId, repositoryId),
    onSettled: () => invalidate(wsKeys.devDocs(ws)),
  });
}
