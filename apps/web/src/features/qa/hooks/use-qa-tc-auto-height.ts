import { useLayoutEffect, type RefObject } from 'react';

function fitHeight(element: HTMLTextAreaElement) {
  element.style.height = 'auto';
  element.style.height = `${element.scrollHeight}px`;
}

/** 줄 수와 자동 줄넘김에 맞춘 입력칸 높이 */
export function useQaTcAutoHeight(
  frame: RefObject<HTMLDivElement | null>,
  value: string,
  enabled: boolean,
) {
  useLayoutEffect(() => {
    const element = frame.current?.querySelector('textarea');
    if (!enabled || !element) {
      return;
    }
    fitHeight(element);
    const observer = new ResizeObserver(() => fitHeight(element));
    observer.observe(frame.current ?? element);
    return () => observer.disconnect();
  }, [frame, value, enabled]);
}
