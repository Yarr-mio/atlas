import { useEffect } from 'react';

/** 서버가 아직 받지 않은 변경이 있으면 탭 닫기 · 새로고침에 브라우저 기본 이탈 확인을 띄운다(LB-6b) */
export function useLeaveGuard(pending: boolean): void {
  useEffect(() => {
    if (!pending) {
      return;
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [pending]);
}
