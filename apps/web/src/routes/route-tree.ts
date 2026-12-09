import { indexRoute } from '@/routes/index';
import { loginRoute } from '@/routes/login';
import { meSettingsRoute } from '@/routes/me-settings';
import { rootRoute } from '@/routes/root';

export const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  meSettingsRoute,
]);
