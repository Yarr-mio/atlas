import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type * as Y from 'yjs';
import { CollabSession, collabUrl } from '@/shared/collab/collab-session';

export interface CollabReader {
  doc: Y.Doc;
  /** 서버 내용을 한 번이라도 받았는지. 받기 전 doc은 비어 있다 */
  synced: boolean;
}

/**
 * 다른 문서를 곁에서 열어 둔다. 접속자로 알리지 않아 그 문서의 "함께 보는 팀원"에 보이지 않는다.
 * 읽기는 useDocSelector. 서버에는 쓰기 가능한 보통 연결이다. 쓰기는 doc-model 명령으로 꼭 필요한 곳만 한다
 * (화면 설계 `정책 추가`의 새 정책 행, SP-6)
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
