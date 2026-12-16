import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type * as Y from 'yjs';
import { CollabSession, collabUrl } from '@/shared/collab/collab-session';

export interface CollabReader {
  doc: Y.Doc;
  /** 서버 내용을 한 번이라도 받았는지. 받기 전 doc은 비어 있다 */
  synced: boolean;
}

/**
 * 다른 문서를 읽기만 하려고 연결한다. 접속자로 알리지 않아 그 문서의 "함께 보는 팀원"에 보이지 않는다.
 * 읽기는 useDocSelector. 서버에는 쓰기 가능한 보통 연결이라(읽기 전용은 이 훅의 약속일 뿐) 이 doc에 쓰지 않는다
 */
export function useCollabReader(
  documentId: string,
  url: string = collabUrl(),
): CollabReader {
  const session = useMemo(
    () => new CollabSession(url, documentId, { announce: false }),
    [url, documentId],
  );
  useEffect(() => {
    session.connect();
    return () => session.disconnect();
  }, [session]);
  const { synced } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  );
  return { doc: session.doc, synced };
}
