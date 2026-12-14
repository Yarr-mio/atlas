import { useCallback, useRef, useSyncExternalStore } from 'react';
import type * as Y from 'yjs';

export type DocSelector<T> = (doc: Y.Doc) => T;

interface Cached<T> {
  doc: Y.Doc;
  select: DocSelector<T>;
  value: T;
  stale: boolean;
}

/**
 * Y.Doc에서 선택 함수로 값을 읽는다(ST-4). 문서가 바뀔 때만 다시 계산하므로
 * 선택 함수는 컴포넌트 밖에 두거나 useCallback으로 고정해 넘긴다.
 */
export function useDocSelector<T>(doc: Y.Doc, select: DocSelector<T>): T {
  const cache = useRef<Cached<T> | null>(null);
  const subscribe = useCallback(
    (notify: () => void) => {
      const onUpdate = () => {
        if (cache.current) {
          cache.current.stale = true;
        }
        notify();
      };
      doc.on('update', onUpdate);
      return () => doc.off('update', onUpdate);
    },
    [doc],
  );
  const getSnapshot = () => {
    const cached = cache.current;
    if (
      cached &&
      !cached.stale &&
      cached.doc === doc &&
      cached.select === select
    ) {
      return cached.value;
    }
    const value = select(doc);
    cache.current = { doc, select, value, stale: false };
    return value;
  };
  return useSyncExternalStore(subscribe, getSnapshot);
}
