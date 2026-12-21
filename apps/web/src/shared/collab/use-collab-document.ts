import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';
import type { CollabPresence } from '@/shared/collab/collab-presence';
import type { RemoteHold } from '@/shared/collab/remote-hold';
import {
  type CollabConnection,
  CollabSession,
  collabUrl,
} from '@/shared/collab/collab-session';

export interface CollabDocument {
  doc: Y.Doc;
  connection: CollabConnection;
  presence: CollabPresence;
  /** 연결 중인 awareness(편집기 커서 · 이름표, C-13). 연결 전이면 null */
  awareness: Awareness | null;
  /** 받은 원격 메시지 보류(D-18) */
  remoteHold: RemoteHold;
}

/** 문서를 열어 두는 동안 Hocuspocus에 연결한다. 읽기는 useDocSelector, 쓰기는 doc-model 명령 */
export function useCollabDocument(
  documentId: string,
  url: string = collabUrl(),
): CollabDocument {
  const session = useMemo(
    () => new CollabSession(url, documentId),
    [url, documentId],
  );
  useEffect(() => {
    session.connect();
    return () => session.disconnect();
  }, [session]);
  const connection = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  );
  const presence = useSyncExternalStore(
    session.presence.subscribe,
    session.presence.getSnapshot,
  );
  const awareness = useSyncExternalStore(
    session.subscribe,
    session.getAwareness,
  );
  return {
    doc: session.doc,
    connection,
    presence,
    awareness,
    remoteHold: session.remoteHold,
  };
}
