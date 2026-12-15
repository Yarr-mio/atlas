import {
  type LoginNotice,
  type LoginRejection,
  OAuthProvider,
} from '@polaris/schema';
import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge, Button, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';
import { AuthCard } from '@/features/auth/components/AuthCard';
import { EmailMismatchCard } from '@/features/auth/components/EmailMismatchCard';
import { ProviderButton } from '@/features/auth/components/ProviderButton';
import { ProviderGlyph } from '@/features/auth/components/ProviderGlyph';
import {
  GITHUB_EMAIL_SETTINGS_URL,
  otherProvider,
  PROVIDER_LABEL,
} from '@/features/auth/lib/providers';

export interface LoginNoticeCardProps {
  notice: LoginNotice;
  onUseOtherAccount: () => void;
}

function InfoRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-11 items-center gap-2.5 rounded-control bg-surface-subtle px-3 text-body-sm text-text">
      {children}
    </div>
  );
}

function OtherAccountButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" onClick={onClick}>
      다른 계정 사용
    </Button>
  );
}

/** K02 이미 가입된 이메일 (AC-2): 자동으로 합치지 않고 기존 수단을 안내한다 */
function EmailTaken({ notice, onUseOtherAccount }: LoginNoticeCardProps) {
  const existing = notice.existingProviders
    .map((p) => OAuthProvider.safeParse(p))
    .find((p) => p.success && p.data !== notice.provider)?.data;
  return (
    <AuthCard title="이미 가입된 이메일입니다">
      <InfoRow>
        {existing && <ProviderGlyph provider={existing} />}
        <span className="min-w-0 flex-1 truncate">{notice.email}</span>
        {existing && (
          <span className="text-caption text-text-tertiary">
            {PROVIDER_LABEL[existing]} 계정
          </span>
        )}
      </InfoRow>
      {existing && <ProviderButton provider={existing} />}
      <OtherAccountButton onClick={onUseOtherAccount} />
    </AuthCard>
  );
}

/** K05 인증된 이메일 필요 (AC-4) */
function VerifiedEmailRequired({ notice }: LoginNoticeCardProps) {
  return (
    <AuthCard title="인증된 이메일이 필요합니다">
      <InfoRow>
        <ProviderGlyph provider={notice.provider} />
        <span className="flex-1">{PROVIDER_LABEL[notice.provider]}</span>
        <Badge tone="warning" dot>
          인증된 이메일 없음
        </Badge>
      </InfoRow>
      {notice.provider === OAuthProvider.enum.github && (
        <a
          href={GITHUB_EMAIL_SETTINGS_URL}
          target="_blank"
          rel="noreferrer"
          className={cx(
            'inline-flex h-11 items-center justify-center gap-2 rounded-control border border-border bg-surface text-body font-medium text-text hover:bg-surface-hover',
            FOCUS_RING,
          )}
        >
          <ExternalLink aria-hidden className="size-4 text-icon" />
          GitHub 이메일 설정 열기
        </a>
      )}
      <ProviderButton provider={otherProvider(notice.provider)} />
    </AuthCard>
  );
}

/** 초대 없는 첫 로그인 (AC-8). 와이어프레임에 없어 K05와 같은 카드로 만든다 */
function InviteRequired({ onUseOtherAccount }: LoginNoticeCardProps) {
  return (
    <AuthCard title="초대가 필요합니다">
      <p className="text-body text-text-secondary">
        지금은 초대받은 사람만 가입할 수 있습니다. 팀 관리자에게 초대를 요청해
        주세요.
      </p>
      <OtherAccountButton onClick={onUseOtherAccount} />
    </AuthCard>
  );
}

/** 연결 흐름에서만 나오지만 로그인 화면에 오면 일반 안내로 보인다 */
function IdentityTaken({ onUseOtherAccount }: LoginNoticeCardProps) {
  return (
    <AuthCard title="이미 다른 계정에 연결된 로그인 수단입니다">
      <OtherAccountButton onClick={onUseOtherAccount} />
    </AuthCard>
  );
}

/** K03: 이메일 초대를 연 채 다른 주소로 가입하려 함. 계정은 만들지 않았다 (제품 판단 1) */
function InviteEmailMismatch({
  notice,
  onUseOtherAccount,
}: LoginNoticeCardProps) {
  return (
    <EmailMismatchCard
      invitedEmail={notice.invitedEmail ?? ''}
      accountEmail={notice.email ?? ''}
      onOtherAccount={onUseOtherAccount}
    />
  );
}

const VIEWS: Record<
  LoginRejection,
  (props: LoginNoticeCardProps) => ReactNode
> = {
  email_taken: EmailTaken,
  verified_email_required: VerifiedEmailRequired,
  invite_required: InviteRequired,
  identity_taken: IdentityTaken,
  invite_email_mismatch: InviteEmailMismatch,
};

/** 막힌 로그인 안내 (K02 · K03 · K05 · 초대 필요) */
export function LoginNoticeCard(props: LoginNoticeCardProps) {
  const View = VIEWS[props.notice.reason];
  return <View {...props} />;
}
