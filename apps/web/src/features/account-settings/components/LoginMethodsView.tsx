import { type Identity, LoginProvider, OAuthProvider } from '@polaris/schema';
import type { ReactNode } from 'react';
import { Badge, Button, Select } from '@/ui';
import { linkUrl, PROVIDER_LABEL, ProviderGlyph } from '@/features/auth';
import { SettingsCard } from '@/features/account-settings/components/SettingsCard';

export interface LoginMethodsViewProps {
  identities: Identity[];
  accountEmail: string;
  message?: string;
  busy?: boolean;
  onUnlink: (identityId: string) => void;
  onChangeEmail: (email: string) => void;
}

const LINK_CLASS =
  'inline-flex h-7 items-center rounded-control border border-border bg-surface px-2.5 text-body-sm font-medium text-text hover:bg-surface-hover';

function ConnectAction({ provider }: { provider: LoginProvider }) {
  const oauth = OAuthProvider.safeParse(provider);
  if (!oauth.success) {
    return (
      <Button variant="secondary" size="sm" disabled>
        연결하기
      </Button>
    );
  }
  return (
    <a href={linkUrl(oauth.data)} className={LINK_CLASS}>
      연결하기
    </a>
  );
}

interface RowProps {
  provider: LoginProvider;
  detail: string;
  children: ReactNode;
}

function MethodRow({ provider, detail, children }: RowProps) {
  return (
    <li className="flex items-center gap-3 border-b border-border-subtle py-3 last:border-b-0">
      <span className="flex size-8 items-center justify-center rounded-control border border-border-subtle">
        <ProviderGlyph provider={provider} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-body font-medium text-text">
          {PROVIDER_LABEL[provider]}
        </span>
        <span className="truncate text-caption text-text-tertiary">
          {detail}
        </span>
      </div>
      {children}
    </li>
  );
}

function verifiedEmails(identities: Identity[]): string[] {
  return [
    ...new Set(identities.filter((i) => i.emailVerified).map((i) => i.email)),
  ];
}

interface IdentityRowProps {
  identity: Identity;
  unlinkable: boolean;
  busy?: boolean;
  onUnlink: (identityId: string) => void;
}

function IdentityRow({
  identity,
  unlinkable,
  busy,
  onUnlink,
}: IdentityRowProps) {
  return (
    <MethodRow provider={identity.provider} detail={identity.email}>
      {identity.emailVerified && (
        <Badge tone="success" dot>
          인증됨
        </Badge>
      )}
      <Button
        variant="ghost"
        size="sm"
        disabled={!unlinkable || busy}
        title={
          unlinkable
            ? undefined
            : '마지막 남은 로그인 수단은 해제할 수 없습니다'
        }
        onClick={() => onUnlink(identity.id)}
      >
        해제
      </Button>
    </MethodRow>
  );
}

interface AccountEmailCardProps {
  identities: Identity[];
  accountEmail: string;
  busy?: boolean;
  onChangeEmail: (email: string) => void;
}

/** 계정 이메일은 연결된 수단의 인증된 이메일 중에서 고른다 (AC-4) */
function AccountEmailCard(props: AccountEmailCardProps) {
  const { identities, accountEmail, busy, onChangeEmail } = props;
  return (
    <SettingsCard title="계정 이메일">
      <Select
        label="계정 이메일"
        hideLabel
        value={accountEmail}
        options={verifiedEmails(identities).map((email) => ({
          value: email,
          label: email,
        }))}
        disabled={busy}
        onChange={onChangeEmail}
        className="w-fit"
      />
    </SettingsCard>
  );
}

/** K01 개인 설정 > 로그인 방법: 수단은 LoginProvider 순서(Google → GitHub → 이메일)로 고정. 연결 · 해제(마지막 1개 불가) · 계정 이메일 선택 */
export function LoginMethodsView(props: LoginMethodsViewProps) {
  const { identities, accountEmail, message, busy, onUnlink, onChangeEmail } =
    props;
  const unlinkable = identities.length > 1;
  return (
    <div className="flex flex-col gap-4">
      {message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {message}
        </p>
      )}
      <SettingsCard title="로그인 수단">
        <ul>
          {LoginProvider.options.flatMap((provider) => {
            const linked = identities.filter((i) => i.provider === provider);
            if (linked.length === 0) {
              return (
                <MethodRow
                  key={provider}
                  provider={provider}
                  detail="연결 안 됨"
                >
                  <ConnectAction provider={provider} />
                </MethodRow>
              );
            }
            return linked.map((identity) => (
              <IdentityRow
                key={identity.id}
                identity={identity}
                unlinkable={unlinkable}
                busy={busy}
                onUnlink={onUnlink}
              />
            ));
          })}
        </ul>
      </SettingsCard>
      <AccountEmailCard
        identities={identities}
        accountEmail={accountEmail}
        busy={busy}
        onChangeEmail={onChangeEmail}
      />
    </div>
  );
}
