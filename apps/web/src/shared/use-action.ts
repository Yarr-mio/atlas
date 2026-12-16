import { useCallback, useState } from 'react';
import { errorMessage } from '@/shared/api-client';

const FALLBACK_MESSAGE = '요청을 처리하지 못했습니다. 다시 시도해 주세요.';

/** 버튼 동작 하나: 진행 중 표시 · 실패 문구(서버 문구, 없으면 fallback) · 성공 뒤 콜백 */
export function useAction(onDone: () => void, fallback = FALLBACK_MESSAGE) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      setBusy(true);
      setMessage(undefined);
      try {
        await action();
        onDone();
      } catch (cause) {
        setMessage(errorMessage(cause, fallback));
      } finally {
        setBusy(false);
      }
    },
    [onDone, fallback],
  );

  const clearMessage = useCallback(() => setMessage(undefined), []);

  return { busy, message, run, clearMessage };
}
