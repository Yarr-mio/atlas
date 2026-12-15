import { useCallback } from 'react';

const CLICK = 'click';

/**
 * 연결점을 끌어 놓은 뒤 브라우저가 보내는 클릭을 한 번 막는다(H3).
 * 누름 · 놓기가 한 노드 안이면 그 클릭이 노드를 골라 방금 고른 새 선을 풀기 때문이다.
 * 클릭은 놓기와 같은 차례에 오므로, 오지 않으면(노드 밖에서 놓기) 다음 차례에 거둔다
 */
export function useConnectClickGuard() {
  return useCallback(() => {
    const swallow = (event: MouseEvent) => {
      event.stopPropagation();
      remove();
    };
    const remove = () => window.removeEventListener(CLICK, swallow, true);
    window.addEventListener(CLICK, swallow, true);
    setTimeout(remove);
  }, []);
}
