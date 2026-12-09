import type { LoginProvider } from '@polaris/schema';
import { Inbox } from 'lucide-react';
import type { ReactNode } from 'react';
import googleIcon from '@/features/auth/assets/google.svg';

const GITHUB_MARK =
  'M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8 0 3.2.9.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1 .9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3';

const GLYPHS: Record<LoginProvider, ReactNode> = {
  google: <img src={googleIcon} alt="" aria-hidden className="size-4" />,
  github: (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4 text-text">
      <path fill="currentColor" d={GITHUB_MARK} />
    </svg>
  ),
  email: <Inbox aria-hidden className="size-4 text-icon" />,
};

export interface ProviderGlyphProps {
  provider: LoginProvider;
}

/** 제공자 글리프 16px (Google · GitHub 상표, 이메일은 아이콘) */
export function ProviderGlyph({ provider }: ProviderGlyphProps) {
  return <span className="flex shrink-0">{GLYPHS[provider]}</span>;
}
