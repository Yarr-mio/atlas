import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';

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
