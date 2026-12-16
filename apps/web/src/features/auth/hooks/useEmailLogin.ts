import { EmailLoginResult } from '@polaris/schema';
import { useCallback, useState } from 'react';
import { apiRequest, NoContent } from '@/shared/api-client';
import { useAction } from '@/shared/use-action';

const SEND_PATH = '/auth/email/code';
const VERIFY_PATH = '/auth/email/verify';
const FALLBACK_ERROR =
  '요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
const RESENT_MESSAGE = '새 인증번호를 보냈습니다. 이전 번호는 쓸 수 없습니다.';

const NOTHING_AFTER = () => undefined;

const postJson = (body: unknown): RequestInit => ({
  method: 'POST',
  body: JSON.stringify(body),
});

/** 이메일 인증번호 로그인 (AC-9): 보내기 · 다시 보내기 · 확인 */
export function useEmailLogin(onComplete: (redirectTo: string) => void) {
  /** 번호를 보낸 주소. 없으면 주소 입력 단계 */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const action = useAction(NOTHING_AFTER, FALLBACK_ERROR);
  const { run: runAction, clearMessage } = action;

  const run = useCallback(
    (task: () => Promise<void>) => {
      setStatus(null);
      return runAction(task);
    },
    [runAction],
  );

  const send = useCallback(
    (email: string) =>
      run(async () => {
        const address = email.trim();
        await apiRequest(SEND_PATH, NoContent, postJson({ email: address }));
        setSentTo(address);
      }),
    [run],
  );

  const resend = useCallback(
    () =>
      run(async () => {
        if (sentTo === null) {
          return;
        }
        await apiRequest(SEND_PATH, NoContent, postJson({ email: sentTo }));
        setStatus(RESENT_MESSAGE);
      }),
    [run, sentTo],
  );

  const verify = useCallback(
    (code: string) =>
      run(async () => {
        const result = await apiRequest(
          VERIFY_PATH,
          EmailLoginResult,
          postJson({ email: sentTo, code }),
        );
        onComplete(result.redirectTo);
      }),
    [run, sentTo, onComplete],
  );

  const changeEmail = useCallback(() => {
    setSentTo(null);
    clearMessage();
    setStatus(null);
  }, [clearMessage]);

  return {
    sentTo,
    error: action.message ?? null,
    status,
    pending: action.busy,
    send,
    resend,
    verify,
    changeEmail,
  };
}
