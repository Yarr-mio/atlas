import type { DevBranchStatus } from '@polaris/schema';
import { useMutation } from '@tanstack/react-query';
import { branchMenuApi } from '@/features/dev-docs/branch-menu/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

interface BranchTarget {
  ws: string;
  projectKey: string;
  branchId: string;
}

/** 폴더 보관 · 되살리기와 담당 추가 · 빼기. 끝나면 트리 · 문서를 다시 읽는다(SSE dev_doc과 같은 범위) */
export function useBranchMenu({ ws, projectKey, branchId }: BranchTarget) {
  const invalidate = useInvalidate();
  const onSettled = () => invalidate(wsKeys.devDocs(ws));
  const setStatus = useMutation({
    mutationFn: (status: DevBranchStatus) =>
      branchMenuApi.setStatus(ws, projectKey, branchId, status),
    onSettled,
  });
  const addAssignee = useMutation({
    mutationFn: (userId: string) =>
      branchMenuApi.addAssignee(ws, projectKey, branchId, userId),
    onSettled,
  });
  const removeAssignee = useMutation({
    mutationFn: (userId: string) =>
      branchMenuApi.removeAssignee(ws, projectKey, branchId, userId),
    onSettled,
  });
  return { setStatus, addAssignee, removeAssignee };
}
