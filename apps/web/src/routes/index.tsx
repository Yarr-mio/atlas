import { createRoute } from '@tanstack/react-router';
import { rootRoute } from '@/routes/root';

function HomePage() {
  return <h1>Polaris</h1>;
}

export const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
});
