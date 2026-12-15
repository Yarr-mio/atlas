import { useEffect, useState } from 'react';
import { DISCONNECT_NOTICE_DELAY_MS } from '@/features/document-presence/lib/notice-copy';
import type { CollabConnection } from '@/shared/collab';

export interface Notice {
  open: boolean;
  dismiss: () => void;
}

/**
 * 첫 동기화 뒤 연결이 2초 넘게 끊기면 연다(LB-6). 다시 연결되고 서버가 변경을 다 받으면
 * 조용히 닫는다(LB-6a). 사용자가 닫으면 다음에 끊길 때까지 닫혀 있다
 */
export function useDisconnectNotice(connection: CollabConnection): Notice {
  const [wasSynced, setWasSynced] = useState(false);
  const [open, setOpen] = useState(false);
  if (connection.synced && !wasSynced) {
    setWasSynced(true);
  }
  const lost = wasSynced && !connection.synced;
  const caughtUp = connection.synced && !connection.pending;
  if (open && caughtUp) {
    setOpen(false);
  }
  useEffect(() => {
    if (!lost) {
      return;
    }
    const timer = setTimeout(() => setOpen(true), DISCONNECT_NOTICE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [lost]);
  return { open, dismiss: () => setOpen(false) };
}
