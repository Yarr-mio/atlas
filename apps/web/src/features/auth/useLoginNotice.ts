import { type LoginNotice, LoginNoticeResponse } from '@polaris/schema';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, NoContent } from '@/features/auth/api-client';

const NOTICE_PATH = '/auth/notice';

/** 아직 읽는 중이면 undefined, 읽었으면 안내 또는 null */
export type NoticeState = LoginNotice | null | undefined;

/** 콜백이 남긴 막힌 로그인 안내를 읽는다. enabled가 아니면 바로 비어 있음 */
export function useLoginNotice(enabled: boolean) {
  const [notice, setNotice] = useState<NoticeState>(enabled ? undefined : null);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let active = true;
    apiRequest(NOTICE_PATH, LoginNoticeResponse)
      .then((body) => active && setNotice(body.notice))
      .catch(() => active && setNotice(null));
    return () => {
      active = false;
    };
  }, [enabled]);

  const dismiss = useCallback(async () => {
    setNotice(null);
    await apiRequest(NOTICE_PATH, NoContent, { method: 'DELETE' });
  }, []);

  return { notice, dismiss };
}
