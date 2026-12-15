import { Inbox } from 'lucide-react';
import { Button } from '@/ui';
import { AuthCard } from '@/features/auth/components/AuthCard';
import { ProviderButton } from '@/features/auth/components/ProviderButton';
import { OAUTH_PROVIDERS } from '@/features/auth/lib/providers';

export interface LoginPageProps {
  /** 이메일로 계속하기 → A02 */
  onEmail: () => void;
}

/** A01 로그인 */
export function LoginPage({ onEmail }: LoginPageProps) {
  return (
    <AuthCard title="로그인">
      {OAUTH_PROVIDERS.map((provider) => (
        <ProviderButton key={provider} provider={provider} />
      ))}
      <div className="flex items-center gap-3 py-1.5 text-caption text-text-tertiary">
        <span className="h-px flex-1 bg-border-subtle" />
        또는
        <span className="h-px flex-1 bg-border-subtle" />
      </div>
      <Button
        variant="secondary"
        size="lg"
        onClick={onEmail}
        leadingIcon={<Inbox aria-hidden />}
      >
        이메일로 계속하기
      </Button>
    </AuthCard>
  );
}
