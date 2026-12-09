import { LoginNoticeCard } from '@/features/auth/LoginNoticeCard';
import { LoginPage } from '@/features/auth/LoginPage';
import { useLoginNotice } from '@/features/auth/useLoginNotice';

export interface LoginScreenProps {
  /** 콜백이 막힌 로그인으로 돌려보냈을 때 (/login?notice=1) */
  showNotice: boolean;
  onNoticeDismissed: () => void;
}

/** /login: 막힌 로그인 안내가 있으면 그것을, 없으면 A01을 보여 준다 */
export function LoginScreen({
  showNotice,
  onNoticeDismissed,
}: LoginScreenProps) {
  const { notice, dismiss } = useLoginNotice(showNotice);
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
  return <LoginPage />;
}
