import { useEffect, useRef } from 'react';
import type { RemoteHold } from '@/shared/collab';

/**
 * 한글 조합 중 원격 반영 보류(D-18): 조합 중인 칸을 팀원이 함께 고쳐도 조합이 끊기지 않는다.
 * 다음 음절의 조합이 곧바로 이어지면 계속 붙잡는다
 */
export function useCompositionHold(remoteHold: RemoteHold) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      remoteHold.release();
    },
    [remoteHold],
  );
  return {
    onCompositionStart: () => {
      clearTimeout(timer.current);
      remoteHold.hold();
    },
    onCompositionEnd: () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => remoteHold.release());
    },
  };
}
