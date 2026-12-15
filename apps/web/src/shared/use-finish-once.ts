import { useRef } from 'react';

// 리뷰(2026-12-17): 흐름 이름 · 선 이름 · 레이어 이름 · 디자인 캔버스 텍스트 입력칸이 각자 두던 "한 번만 끝내기" 가드(같은 본문 4벌)를 모았다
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
