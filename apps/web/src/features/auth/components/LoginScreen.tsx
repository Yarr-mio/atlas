import { useState } from 'react';
import { EmailLoginCard } from '@/features/auth/components/EmailLoginCard';
import { LoginNoticeCard } from '@/features/auth/components/LoginNoticeCard';
import { LoginPage } from '@/features/auth/components/LoginPage';
import { useLoginNotice } from '@/features/auth/hooks/useLoginNotice';

export interface LoginScreenProps {
  /** 콜백이 막힌 로그인으로 돌려보냈을 때 (/login?notice=1) */
  showNotice: boolean;
  onNoticeDismissed: () => void;
}

/** 로그인 뒤에는 앱을 새로 읽어 세션 쿠키로 시작한다 (제공자 로그인과 같다) */
function reloadAt(path: string): void {
  window.location.assign(path);
}

/** /login: 막힌 로그인 안내가 있으면 그것을, 없으면 A01(이메일을 고르면 A02)을 보여 준다 */
export function LoginScreen({
  showNotice,
  onNoticeDismissed,
}: LoginScreenProps) {
  const { notice, dismiss } = useLoginNotice(showNotice);
  const [byEmail, setByEmail] = useState(false);
  if (notice === undefined) {
    return null;
  }
  if (notice) {
    return (
      <LoginNoticeCard
        notice={notice}
        onUseOtherAccount={() => {
          void dismiss().finally(onNoticeDismissed);
        }}
      />
    );
  }
  if (byEmail) {
    return (
      <EmailLoginCard
        onBack={() => {
          setByEmail(false);
        }}
        onComplete={reloadAt}
      />
    );
  }
  return (
    <LoginPage
      onEmail={() => {
        setByEmail(true);
      }}
    />
  );
}
