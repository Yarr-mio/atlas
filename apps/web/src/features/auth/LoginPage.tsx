import { Inbox } from 'lucide-react';
import { Button } from '@/ui';
import { AuthCard } from '@/features/auth/AuthCard';
import { ProviderButton } from '@/features/auth/ProviderButton';
import { OAUTH_PROVIDERS } from '@/features/auth/providers';

/** A01 로그인. 이메일 인증번호(AC-9)는 W02-04에서 붙여 지금은 자리만 둔다 */
export function LoginPage() {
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
        disabled
        leadingIcon={<Inbox aria-hidden />}
      >
        이메일로 계속하기
      </Button>
    </AuthCard>
  );
}
