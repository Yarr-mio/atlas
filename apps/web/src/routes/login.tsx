import { createRoute, useNavigate } from '@tanstack/react-router';
import { LoginScreen, parseLoginSearch } from '@/features/auth';
import { rootRoute } from '@/routes/root';

function LoginRoute() {
  const search = loginRoute.useSearch();
  const navigate = useNavigate();
  return (
    <LoginScreen
      showNotice={search.notice === true}
      onNoticeDismissed={() => void navigate({ to: '/login', search: {} })}
    />
  );
}

export const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  validateSearch: parseLoginSearch,
  component: LoginRoute,
});
