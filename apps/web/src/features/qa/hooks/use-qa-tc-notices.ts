import { useEffect, useState } from 'react';
import type { CollabConnection } from '@/shared/collab';

const DISCONNECT_DELAY_MS = 2000;

/** TC 저장 거절 안내, 새 신호마다 다시 표시 */
export function useQaTcRejectedNotice(
  rejected: CollabConnection['storeRejected'],
) {
  const [dismissed, setDismissed] = useState(rejected);
  return {
    open: rejected !== null && rejected !== dismissed,
    dismiss: () => setDismissed(rejected),
  };
}

/** 동기화 뒤 연결이 끊긴 상태 안내 */
export function useQaTcDisconnectNotice(connection: CollabConnection) {
  const [wasSynced, setWasSynced] = useState(false);
  const [open, setOpen] = useState(false);
  if (connection.synced && !wasSynced) {
    setWasSynced(true);
  }
  const lost = connection.denied !== null || (wasSynced && !connection.synced);
  const caughtUp = connection.synced && !connection.pending;
  if (open && (caughtUp || !lost)) {
    setOpen(false);
  }
  useEffect(() => {
    if (!lost) {
      return;
    }
    const delay = connection.denied === null ? DISCONNECT_DELAY_MS : 0;
    const timer = setTimeout(() => setOpen(true), delay);
    return () => clearTimeout(timer);
  }, [lost, connection.denied]);
  return { open: open && lost, dismiss: () => setOpen(false) };
}
