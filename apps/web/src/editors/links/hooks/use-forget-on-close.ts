import { useEffect, useRef } from 'react';
import { useLinkScope } from '@/editors/links/hooks/link-scope';

/**
 * 이 항목의 패널이 닫히거나 다른 항목으로 바뀌면 연결 범위에 알린다. 개발 모드의 StrictMode는 effect를 바로 뗐다
 * 붙이므로, 뗀 뒤에도 정말 사라졌는지 보고 알린다
 */
export function useForgetOnClose(itemId: string): void {
  const forget = useLinkScope()?.forget;
  const shown = useRef<string | null>(null);
  useEffect(() => {
    shown.current = itemId;
    return () => {
      shown.current = null;
      queueMicrotask(() => {
        if (shown.current !== itemId) {
          forget?.(itemId);
        }
      });
    };
  }, [itemId, forget]);
}
