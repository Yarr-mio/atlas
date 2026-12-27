import type { LoginRejection, Me } from '@polaris/schema';
import { User } from 'lucide-react';
import { lazy, Suspense, type ReactNode } from 'react';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';
import { DevicesSection } from '@/features/account-settings/components/DevicesSection';
import { LoginMethodsSection } from '@/features/account-settings/components/LoginMethodsSection';
import { ProfileSection } from '@/features/account-settings/components/ProfileSection';

const ConnectedAppsSection = lazy(() =>
  import('@/features/account-settings/components/ConnectedAppsSection').then(
    (m) => ({ default: m.ConnectedAppsSection }),
  ),
);
const PatSection = lazy(() =>
  import('@/features/account-settings/components/PatSection').then((m) => ({
    default: m.PatSection,
  })),
);
import { useMe } from '@/features/account-settings/api/queries';
import {
  SETTINGS_TAB_LABEL,
  SETTINGS_TABS,
  type SettingsTab,
} from '@/features/account-settings/lib/settings-search';
import { meKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

export interface AccountSettingsPageProps {
  tab: SettingsTab;
  linkError?: LoginRejection;
  onTabChange: (tab: SettingsTab) => void;
}

interface TabBodyProps {
  tab: SettingsTab;
  me: Me;
  linkError?: LoginRejection;
  onChanged: () => void;
  onTabChange: (tab: SettingsTab) => void;
}

function TabBody({ tab, me, linkError, onChanged, onTabChange }: TabBodyProps) {
  const bodies: Record<SettingsTab, () => ReactNode> = {
    profile: () => <ProfileSection key={me.name} me={me} onSaved={onChanged} />,
    login: () => (
      <LoginMethodsSection
        accountEmail={me.email}
        linkError={linkError}
        onAccountChanged={onChanged}
      />
    ),
    apps: () => (
      <Suspense fallback={null}>
        <ConnectedAppsSection onOpenPat={() => onTabChange('pat')} />
      </Suspense>
    ),
    pat: () => (
      <Suspense fallback={null}>
        <PatSection />
      </Suspense>
    ),
    devices: () => <DevicesSection />,
  };
  return bodies[tab]();
}

/** 개인 설정 (K01 · F03 + 프로필). 머리 · 탭 · 탭 본문 */
export function AccountSettingsPage({
  tab,
  linkError,
  onTabChange,
}: AccountSettingsPageProps) {
  const me = useMe();
  const invalidate = useInvalidate();
  if (!me.data) {
    return null;
  }
  return (
    <div className="flex min-h-full flex-col bg-surface-subtle">
      <header className="flex flex-col gap-4 border-b border-border bg-surface px-7 pt-6">
        <div className="flex items-center gap-3">
          <span className="flex size-8 items-center justify-center rounded-control bg-surface-muted text-icon">
            <User aria-hidden className="size-4" />
          </span>
          <div className="flex flex-col">
            <h1 className="text-h1 font-semibold text-text">개인 설정</h1>
            <span className="text-caption text-text-tertiary">
              {me.data.name} · {me.data.email}
            </span>
          </div>
        </div>
        <div role="tablist" className="flex gap-6">
          {SETTINGS_TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={key === tab}
              onClick={() => onTabChange(key)}
              className={cx(
                'border-b-2 px-2.5 pb-2.5 text-body',
                key === tab
                  ? 'border-border-accent font-medium text-text-accent'
                  : 'border-transparent text-text-secondary hover:text-text',
                FOCUS_RING,
              )}
            >
              {SETTINGS_TAB_LABEL[key]}
            </button>
          ))}
        </div>
      </header>
      <section role="tabpanel" className="max-w-206 p-7">
        <TabBody
          tab={tab}
          me={me.data}
          linkError={linkError}
          onChanged={() => invalidate(meKeys.profile)}
          onTabChange={onTabChange}
        />
      </section>
    </div>
  );
}
