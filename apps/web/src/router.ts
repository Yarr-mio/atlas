import { createRouter } from '@tanstack/react-router';
import { routeTree } from '@/routes/route-tree';
import { createQueryClient } from '@/shared/query/query-client';

export const router = createRouter({
  routeTree,
  context: { queryClient: createQueryClient() },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
