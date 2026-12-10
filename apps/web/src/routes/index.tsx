import { createRoute, redirect } from '@tanstack/react-router';
import { homeLinkOf } from '@/features/app-shell';
import { authedRoute } from '@/routes/authed';

export const indexRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: '/',
  beforeLoad: ({ context }) => {
    if (context.shell) {
      redirect({ throw: true, ...homeLinkOf(context.shell), replace: true });
    }
  },
});
