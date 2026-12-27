import { useEffect, useLayoutEffect, useRef } from 'react';

/** 창이 화면에서 사라져 포커스를 잃으면 창을 연 요소로 돌려줌 */
export function useReturnFocus(open: boolean) {
  const opener = useRef<Element | null>(null);

  useLayoutEffect(() => {
    opener.current = open ? (opener.current ?? document.activeElement) : null;
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    return () => {
      const target = opener.current;
      if (document.activeElement !== document.body) {
        return;
      }
      if (target instanceof HTMLElement && target.isConnected) {
        target.focus();
      }
    };
  }, [open]);
}
