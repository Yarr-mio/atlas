import { useEffect, useState } from 'react';
import { MINUTE_MS } from '@/shared/time';

/** 화면을 켜 둔 동안 1분마다 바뀌는 지금 시각("12분 전"을 다시 셈) */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), MINUTE_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}
