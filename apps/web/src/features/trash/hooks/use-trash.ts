import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { trashApi } from '@/features/trash/api/api';
import { wsKeys } from '@/shared/query/keys';

/** F10 목록 */
export function useTrash(ws: string, projectKey: string) {
  return useQuery({
    queryKey: wsKeys.trashList(ws, projectKey),
    queryFn: () => trashApi.list(ws, projectKey),
  });
}

/** 복원 · 영구 삭제. 끝나면 휴지통 목록을 다시 읽는다(대상 목록은 SSE가 무효화) */
export function useTrashMutations(ws: string, projectKey: string) {
  const client = useQueryClient();
  const onSuccess = () =>
    client.invalidateQueries({ queryKey: wsKeys.trash(ws) });
  const restore = useMutation({
    mutationFn: (itemId: string) => trashApi.restore(ws, projectKey, itemId),
    onSuccess,
  });
  const purge = useMutation({
    mutationFn: (itemId: string) => trashApi.purge(ws, projectKey, itemId),
    onSuccess,
  });
  return { restore, purge };
}
