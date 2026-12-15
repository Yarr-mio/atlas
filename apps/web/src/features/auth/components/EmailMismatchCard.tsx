import { Button } from '@/ui';
import { AuthCard } from '@/features/auth/components/AuthCard';
import { InfoList, InfoListRow } from '@/features/auth/components/InfoList';

export interface EmailMismatchCardProps {
  invitedEmail: string;
  accountEmail: string;
  /** 계정이 있을 때만(초대 수락 단계). 가입 전에 막혔으면 연결할 계정이 없다 */
  onLinkMethods?: () => void;
  onOtherAccount: () => void;
}

/** K03 초대 이메일 불일치 (AC-5) */
export function EmailMismatchCard({
  invitedEmail,
  accountEmail,
  onLinkMethods,
  onOtherAccount,
}: EmailMismatchCardProps) {
  return (
    <AuthCard title="이 초대는 다른 이메일로 보낸 것입니다">
      <InfoList>
        <InfoListRow label="초대 받은 이메일">{invitedEmail}</InfoListRow>
        <InfoListRow label="로그인한 계정">{accountEmail}</InfoListRow>
      </InfoList>
      {onLinkMethods && (
        <Button size="lg" onClick={onLinkMethods}>
          로그인 방법 연결
        </Button>
      )}
      <Button variant="secondary" size="lg" onClick={onOtherAccount}>
        다른 계정으로 로그인
      </Button>
    </AuthCard>
  );
}
