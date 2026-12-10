import type { InvitePreview } from '@polaris/schema';
import type { ReactNode } from 'react';
import { Avatar, Badge, Button } from '@/ui';
import { AuthCard } from '@/features/auth';

function InfoBox({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 rounded-control bg-surface-subtle px-3 py-2.5 text-body-sm">
      {children}
    </dl>
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-text-tertiary">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 text-text">{children}</dd>
    </>
  );
}

export interface InviteCardProps {
  invite: InvitePreview;
  busy?: boolean;
  message?: string;
  onAccept: () => void;
  onDecline: () => void;
}

/** A03 초대 수락: 제목이 팀 이름, 초대한 사람 · 팀 역할, 거절 · 초대 수락 */
export function InviteCard({
  invite,
  busy,
  message,
  onAccept,
  onDecline,
}: InviteCardProps) {
  return (
    <AuthCard title={`${invite.workspaceName}에 초대되었습니다`}>
      <InfoBox>
        <InfoRow label="초대한 사람">
          <Avatar name={invite.inviterName} size={20} aria-hidden />
          <span className="truncate">{invite.inviterName}</span>
        </InfoRow>
        <InfoRow label="팀 역할">
          <Badge>{invite.role}</Badge>
        </InfoRow>
      </InfoBox>
      {message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {message}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          size="lg"
          disabled={busy}
          onClick={onDecline}
        >
          거절
        </Button>
        <Button size="lg" disabled={busy} onClick={onAccept}>
          초대 수락
        </Button>
      </div>
    </AuthCard>
  );
}

export interface EmailMismatchCardProps {
  invitedEmail: string;
  accountEmail: string;
  onLinkMethods: () => void;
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
      <InfoBox>
        <InfoRow label="초대 받은 이메일">{invitedEmail}</InfoRow>
        <InfoRow label="로그인한 계정">{accountEmail}</InfoRow>
      </InfoBox>
      <Button size="lg" onClick={onLinkMethods}>
        로그인 방법 연결
      </Button>
      <Button variant="secondary" size="lg" onClick={onOtherAccount}>
        다른 계정으로 로그인
      </Button>
    </AuthCard>
  );
}

/** 만료 · 사용 · 취소된 초대, 열어 둔 초대 없음. 와이어프레임에 없어 K05와 같은 카드로 */
export function InviteUnavailableCard({
  message,
  onHome,
}: {
  message: string;
  onHome: () => void;
}) {
  return (
    <AuthCard title="초대를 열 수 없습니다">
      <p className="text-body text-text-secondary">{message}</p>
      <Button variant="secondary" size="lg" onClick={onHome}>
        처음으로
      </Button>
    </AuthCard>
  );
}
