import { useRef } from 'react';

/** 바로 고치기 칸을 한 번만 끝낸다. Enter 뒤 따라오는 blur처럼 두 번 와도 onDone은 한 번 */
export function useFinishOnce<T>(
  onDone: (result: T) => void,
): (result: T) => void {
  const done = useRef(false);
  return (result: T) => {
    if (!done.current) {
      done.current = true;
      onDone(result);
    }
  };
}
