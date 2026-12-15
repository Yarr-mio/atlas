import type { FocusEvent } from 'react';

/**
 * 포커스가 정말 감싸개 밖으로 나갔을 때만 onLeave를 부르는 blur 처리기.
 * 안의 편집기 화면을 다시 만들 때(StrictMode의 두 번 붙이기 · 설정 변경)는 옛 화면이 포커스를 잃었다가
 * 같은 커밋 안에서 새 화면이 다시 받으므로, 커밋이 끝난 뒤(마이크로태스크) 포커스 자리를 보고 정한다
 */
export function onFocusLeave<T extends HTMLElement>(onLeave: () => void) {
  return (event: FocusEvent<T>) => {
    const container = event.currentTarget;
    if (container.contains(event.relatedTarget)) {
      return;
    }
    queueMicrotask(() => {
      if (!container.contains(document.activeElement)) {
        onLeave();
      }
    });
  };
}
