import { useEffect, useState } from 'react';
import { inviteApi } from '@/features/invite/api/api';
import { InviteUnavailableCard } from '@/features/invite/components/InviteCards';
import { errorMessage } from '@/shared/api-client';

const FALLBACK_MESSAGE = '초대를 열지 못했습니다. 링크를 다시 확인해 주세요.';

export interface HoldInviteProps {
  token: string;
  onHeld: () => void;
  onHome: () => void;
}

/** `/invite/:token`: 토큰을 서버 쿠키에 맡기고 `/invite`로 바꿔 간다(URL · 기록에 토큰을 남기지 않음) */
export function HoldInvite({ token, onHeld, onHome }: HoldInviteProps) {
  const [message, setMessage] = useState<string>();

  useEffect(() => {
    let active = true;
    inviteApi
      .hold(token)
      .then(() => {
        if (active) {
          onHeld();
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setMessage(errorMessage(cause, FALLBACK_MESSAGE));
        }
      });
    return () => {
      active = false;
    };
  }, [token, onHeld]);

  return message ? (
    <InviteUnavailableCard message={message} onHome={onHome} />
  ) : null;
}
