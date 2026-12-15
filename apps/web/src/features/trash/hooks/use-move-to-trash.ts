import type { TrashItem, TrashKind } from '@polaris/schema';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { trashApi } from '@/features/trash/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useExpiringState } from '@/shared/use-expiring-state';

const UNDO_TOAST_MS = 6000;

/**
 * 휴지통으로 옮기기 + I03 되돌리기. 대상 화면(W11 개발 문서 · W13 이슈)의 삭제 버튼이 move를 부르고
 * moved가 있는 동안 TrashUndoToast를 띄운다
 */
export function useMoveToTrash(ws: string, projectKey: string) {
  const client = useQueryClient();
  // 리뷰(2026-12-17): 타이머 효과를 shared/use-expiring-state로 옮겼다(팀 설정 Toast와 같은 본문)
  const [moved, setMoved] = useExpiringState<TrashItem>(UNDO_TOAST_MS);

  const refresh = useCallback(
    () => client.invalidateQueries({ queryKey: wsKeys.trash(ws) }),
    [client, ws],
  );

  const move = useCallback(
    async (kind: TrashKind, targetId: string) => {
      setMoved(await trashApi.move(ws, projectKey, kind, targetId));
      void refresh();
    },
    [ws, projectKey, refresh, setMoved],
  );

  const undo = useCallback(async () => {
    if (!moved) {
      return;
    }
    setMoved(undefined);
    await trashApi.restore(ws, projectKey, moved.id);
    void refresh();
  }, [moved, ws, projectKey, refresh, setMoved]);

  return { moved, move, undo };
}
