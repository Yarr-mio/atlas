import { createRoute, useNavigate } from '@tanstack/react-router';
import {
  AccountSettingsPage,
  parseSettingsSearch,
} from '@/features/account-settings';
import { rootRoute } from '@/routes/root';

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
  getParentRoute: () => rootRoute,
  path: '/me/settings',
  validateSearch: parseSettingsSearch,
  component: MeSettingsRoute,
});
