import { useEffect, useState } from 'react';
import { DISCONNECT_NOTICE_DELAY_MS } from '@/features/document-presence';
import { type CollabConnection, ConnectionStatus } from '@/shared/collab';

/**
 * 편집기를 그려도 되는지(C+10): 서버 내용을 한 번 다 받았거나, 연결이 거절됐거나,
 * 받기 전에 끊긴 뒤 끊김 토스트와 같은 시간(LB-6)이 지났다. 한 번 그리면 다시 연결 중에도 그대로 둔다
 */
export function useDocumentReady(connection: CollabConnection): boolean {
  const [lost, setLost] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  if (connection.status === ConnectionStatus.Disconnected && !lost) {
    setLost(true);
  }
  const ready = connection.loaded || connection.denied !== null || gaveUp;
  useEffect(() => {
    if (!lost || ready) {
      return;
    }
    const timer = setTimeout(() => setGaveUp(true), DISCONNECT_NOTICE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [lost, ready]);
  return ready;
}
