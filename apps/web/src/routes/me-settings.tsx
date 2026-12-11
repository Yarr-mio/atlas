import { createRoute, useNavigate } from '@tanstack/react-router';
import {
  AccountSettingsPage,
  parseSettingsSearch,
} from '@/features/account-settings';
import { shellRoute } from '@/routes/shell';

function MeSettingsRoute() {
  const search = meSettingsRoute.useSearch();
  const navigate = useNavigate();
  return (
    <AccountSettingsPage
      tab={search.tab}
      linkError={search.error}
      onTabChange={(tab) =>
        void navigate({ to: '/me/settings', search: { tab } })
      }
    />
  );
}

export const meSettingsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: 'me/settings',
  staticData: { crumb: '개인 설정' },
  validateSearch: parseSettingsSearch,
  component: MeSettingsRoute,
});
