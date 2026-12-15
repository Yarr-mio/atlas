import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';

// 리뷰(2026-12-17): 팀 설정 Toast 문구와 휴지통 되돌리기 Toast가 각자 두던 "잠깐 뒤 비우는 상태"(같은 본문)를 모았다
/** 값을 넣으면 durationMs 뒤 스스로 비워지는 상태. 새 값을 넣으면 시간을 다시 센다 */
export function useExpiringState<T>(
  durationMs: number,
): [T | undefined, Dispatch<SetStateAction<T | undefined>>] {
  const [value, setValue] = useState<T>();

  useEffect(() => {
    if (!value) {
      return;
    }
    const timer = setTimeout(() => setValue(undefined), durationMs);
    return () => clearTimeout(timer);
  }, [value, durationMs]);

  return [value, setValue];
}
