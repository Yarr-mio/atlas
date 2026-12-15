import { useCallback, useState } from 'react';
import { errorMessage } from '@/shared/api-client';

const FALLBACK_MESSAGE = '요청을 처리하지 못했습니다. 다시 시도해 주세요.';

/** 버튼 동작 하나: 진행 중 표시 · 실패 문구 · 성공 뒤 콜백 */
export function useAction(onDone: () => void) {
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
        // 리뷰(2026-12-17): 실패 문구 고르기를 shared/api-client의 errorMessage로 바꿨다
        setMessage(errorMessage(cause, FALLBACK_MESSAGE));
      } finally {
        setBusy(false);
      }
    },
    [onDone],
  );

  return { busy, message, run };
}
