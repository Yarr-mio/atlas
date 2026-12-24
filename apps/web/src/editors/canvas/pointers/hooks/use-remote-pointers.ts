import { useMemo, useSyncExternalStore } from 'react';
import type { Awareness } from 'y-protocols/awareness';
import {
  type RemotePointer,
  RemotePointerStore,
} from '@/editors/canvas/pointers/lib/remote-pointers';

/** 같은 페이지를 보는 팀원의 포인터 */
export function useRemotePointers(
  awareness: Awareness,
  page: string,
): readonly RemotePointer[] {
  const store = useMemo(
    () => new RemotePointerStore(awareness, page),
    [awareness, page],
  );
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
