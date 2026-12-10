import { createRouter } from '@tanstack/react-router';
import { loadShellData } from '@/features/app-shell';
import { routeTree } from '@/routes/route-tree';

export const router = createRouter({
  routeTree,
  context: { loadShell: loadShellData },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
