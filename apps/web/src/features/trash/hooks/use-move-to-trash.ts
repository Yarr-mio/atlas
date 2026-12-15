import type { TrashItem, TrashKind } from '@polaris/schema';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { trashApi } from '@/features/trash/api/api';
import { wsKeys } from '@/shared/query/keys';

const UNDO_TOAST_MS = 6000;

/**
 * 휴지통으로 옮기기 + I03 되돌리기. 대상 화면(W11 개발 문서 · W13 이슈)의 삭제 버튼이 move를 부르고
 * moved가 있는 동안 TrashUndoToast를 띄운다
 */
export function useMoveToTrash(ws: string, projectKey: string) {
  const client = useQueryClient();
  const [moved, setMoved] = useState<TrashItem>();

  useEffect(() => {
    if (!moved) {
      return;
    }
    const timer = setTimeout(() => setMoved(undefined), UNDO_TOAST_MS);
    return () => clearTimeout(timer);
  }, [moved]);

  const refresh = useCallback(
    () => client.invalidateQueries({ queryKey: wsKeys.trash(ws) }),
    [client, ws],
  );

  const move = useCallback(
    async (kind: TrashKind, targetId: string) => {
      setMoved(await trashApi.move(ws, projectKey, kind, targetId));
      void refresh();
    },
    [ws, projectKey, refresh],
  );

  const undo = useCallback(async () => {
    if (!moved) {
      return;
    }
    setMoved(undefined);
    await trashApi.restore(ws, projectKey, moved.id);
    void refresh();
  }, [moved, ws, projectKey, refresh]);

  return { moved, move, undo };
}
