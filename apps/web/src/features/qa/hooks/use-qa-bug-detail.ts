import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  AssignQaBugInput,
  CommentQaBugInput,
  FixQaBugInput,
  HoldQaBugInput,
  NeedsReproQaBugInput,
  ReassignQaBugInput,
  ReverifyQaBugInput,
} from '@polaris/schema';
import { qaBugApi } from '@/features/qa/api/bugs';
import { ApiError, HttpStatus } from '@/shared/api-client';
import { wsKeys } from '@/shared/query/keys';

export function qaBugSeqKey(seq: number): string {
  return `seq-${seq}`;
}

export function useQaBugBySeq(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  seq: number,
) {
  return useQuery({
    queryKey: [
      ...wsKeys.qaBugs(ws, projectId ?? ''),
      qaBugSeqKey(seq),
    ] as const,
    queryFn:
      projectId === undefined
        ? skipToken
        : () => qaBugApi.getBySeq(ws, projectKey, seq),
  });
}

export function useQaBugAssignees(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: [...wsKeys.qaBugs(ws, projectId ?? ''), 'assignees'] as const,
    queryFn:
      projectId === undefined
        ? skipToken
        : () => qaBugApi.assigneeOptions(ws, projectKey),
    enabled: enabled && projectId !== undefined,
  });
}

function useBugWrite(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
) {
  const client = useQueryClient();
  return async () => {
    if (projectId) {
      await client.invalidateQueries({
        queryKey: wsKeys.qaBugs(ws, projectId),
      });
    }
  };
}

export function useAssignQaBug(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  bugId: string,
) {
  const refresh = useBugWrite(ws, projectKey, projectId);
  return useMutation({
    mutationFn: (input: AssignQaBugInput) =>
      qaBugApi.assign(ws, projectKey, bugId, input),
    onSuccess: refresh,
  });
}

export function useNeedsReproQaBug(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  bugId: string,
) {
  const refresh = useBugWrite(ws, projectKey, projectId);
  return useMutation({
    mutationFn: (input: NeedsReproQaBugInput) =>
      qaBugApi.needsRepro(ws, projectKey, bugId, input),
    onSuccess: refresh,
  });
}

export function useStartFixQaBug(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  bugId: string,
) {
  const refresh = useBugWrite(ws, projectKey, projectId);
  return useMutation({
    mutationFn: () => qaBugApi.startFix(ws, projectKey, bugId),
    onSuccess: refresh,
  });
}

export function useFixQaBug(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  bugId: string,
) {
  const refresh = useBugWrite(ws, projectKey, projectId);
  return useMutation({
    mutationFn: (input: FixQaBugInput) =>
      qaBugApi.fix(ws, projectKey, bugId, input),
    onSuccess: refresh,
  });
}

export function useReverifyQaBug(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  bugId: string,
) {
  const refresh = useBugWrite(ws, projectKey, projectId);
  return useMutation({
    mutationFn: (input: ReverifyQaBugInput) =>
      qaBugApi.reverify(ws, projectKey, bugId, input),
    onSuccess: refresh,
  });
}

/** 지정한 사람의 작업, 상태 충돌이면 상세를 다시 불러옴 */
export function useAssignerActions(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  bugId: string,
) {
  const refresh = useBugWrite(ws, projectKey, projectId);
  const onError = async (error: unknown) => {
    if (error instanceof ApiError && error.status === HttpStatus.Conflict) {
      await refresh();
    }
  };
  const hold = useMutation({
    mutationFn: (input: HoldQaBugInput) =>
      qaBugApi.hold(ws, projectKey, bugId, input),
    onSuccess: refresh,
    onError,
  });
  const reopen = useMutation({
    mutationFn: () => qaBugApi.reopen(ws, projectKey, bugId),
    onSuccess: refresh,
    onError,
  });
  const reassign = useMutation({
    mutationFn: (input: ReassignQaBugInput) =>
      qaBugApi.reassign(ws, projectKey, bugId, input),
    onSuccess: refresh,
    onError,
  });
  return { hold, reopen, reassign };
}

export function useCommentQaBug(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  bugId: string,
) {
  const refresh = useBugWrite(ws, projectKey, projectId);
  return useMutation({
    mutationFn: (input: CommentQaBugInput) =>
      qaBugApi.comment(ws, projectKey, bugId, input),
    onSuccess: refresh,
  });
}
