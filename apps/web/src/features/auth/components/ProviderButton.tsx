import type { OAuthProvider } from '@polaris/schema';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';
import { ProviderGlyph } from '@/features/auth/components/ProviderGlyph';
import { loginUrl, PROVIDER_LABEL } from '@/features/auth/lib/providers';

export interface ProviderButtonProps {
  provider: OAuthProvider;
  href?: string;
}

/** "Google로 계속하기" — 제공자 로그인은 전체 페이지 이동이라 링크다 */
export function ProviderButton({ provider, href }: ProviderButtonProps) {
  return (
    <a
      href={href ?? loginUrl(provider)}
      className={cx(
        'inline-flex h-11 items-center justify-center gap-2 rounded-control border border-border bg-surface text-body font-medium text-text hover:bg-surface-hover',
        FOCUS_RING,
      )}
    >
      <ProviderGlyph provider={provider} />
      {PROVIDER_LABEL[provider]}로 계속하기
    </a>
  );
}
