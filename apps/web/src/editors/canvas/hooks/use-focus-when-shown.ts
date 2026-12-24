import { type RefObject, useEffect } from 'react';

/** 포커스를 다시 시도하는 최대 프레임 수 */
const MAX_FRAMES = 10;

/**
 * 막 만든 노드의 입력칸에 포커스를 준다. React Flow는 크기를 잴 때까지 노드를 숨기므로(visibility)
 * 처음 그릴 때의 autoFocus가 먹지 않는다. 보이게 될 때까지 프레임마다 다시 시도한다
 */
export function useFocusWhenShown(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let frame = 0;
    let handle = 0;
    const tryFocus = () => {
      const element = ref.current;
      if (!element || document.activeElement === element) {
        return;
      }
      element.focus();
      frame += 1;
      if (frame < MAX_FRAMES) {
        handle = requestAnimationFrame(tryFocus);
      }
    };
    tryFocus();
    return () => cancelAnimationFrame(handle);
  }, [ref]);
}
