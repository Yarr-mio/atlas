import type { InvitePreview } from '@polaris/schema';
import { Avatar, Badge, Button } from '@/ui';
import { AuthCard, InfoList, InfoListRow } from '@/features/auth';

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
      <InfoList>
        <InfoListRow label="초대한 사람">
          <Avatar name={invite.inviterName} size={20} aria-hidden />
          <span className="truncate">{invite.inviterName}</span>
        </InfoListRow>
        <InfoListRow label="팀 역할">
          <Badge>{invite.role}</Badge>
        </InfoListRow>
      </InfoList>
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
