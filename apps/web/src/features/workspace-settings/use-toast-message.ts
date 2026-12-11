import { useEffect, useState } from 'react';

const TOAST_MS = 4000;

/** 잠깐 보였다 사라지는 Toast 문구 하나 */
export function useToastMessage() {
  const [message, setMessage] = useState<string>();

  useEffect(() => {
    if (!message) {
      return;
    }
    const timer = setTimeout(() => setMessage(undefined), TOAST_MS);
    return () => clearTimeout(timer);
  }, [message]);

  return { message, show: setMessage };
}
