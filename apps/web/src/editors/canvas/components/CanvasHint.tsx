import type { ReactNode } from 'react';

// 리뷰(2026-12-17): IA 이동 연결 · 정책 관계 연결이 같은 알약 마크업을 각자 두던 것을 모았다
/** 캔버스 위 가운데 안내 알약. 화면 읽기 도구에 알리고 누르기는 통과시킨다 */
export function CanvasHint({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-control bg-surface-inverse px-3 py-1.5 text-body-sm text-text-inverse shadow-popover"
    >
      {children}
    </div>
  );
}
