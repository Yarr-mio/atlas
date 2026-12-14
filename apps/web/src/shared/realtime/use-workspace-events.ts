import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { API_BASE } from '@/shared/api-client';
import { listenWorkspaceEvents } from '@/shared/realtime/workspace-events';

/** 팀 하나의 변경 알림을 듣고 쿼리를 무효화한다. ws가 없으면 연결하지 않는다. onAccessLost는 고정해 넘긴다 */
export function useWorkspaceEvents(
  ws: string | undefined,
  onAccessLost: () => void,
): void {
  const client = useQueryClient();
  useEffect(() => {
    if (ws === undefined) {
      return;
    }
    const source = new EventSource(
      `${API_BASE}/workspaces/${encodeURIComponent(ws)}/events`,
      { withCredentials: true },
    );
    const stop = listenWorkspaceEvents({ source, ws, client, onAccessLost });
    return () => {
      stop();
      source.close();
    };
  }, [ws, client, onAccessLost]);
}
