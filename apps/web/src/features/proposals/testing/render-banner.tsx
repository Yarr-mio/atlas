import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render } from 'vitest-browser-react';
import { ProposalBanner } from '@/features/proposals';
import { DOC_ID } from '@/features/proposals/testing/proposal-seed';
import { createQueryClient } from '@/shared/query/query-client';

/** 기획 문서 주소에서 제안 알림 바를 그린다 */
export async function renderBanner(client = createQueryClient()) {
  const root = createRootRoute();
  const route = createRoute({
    getParentRoute: () => root,
    path: '/$ws/$projectKey',
    component: () => (
      <QueryClientProvider client={client}>
        <ProposalBanner documentId={DOC_ID} />
      </QueryClientProvider>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ['/polaris/ATLAS'] }),
  });
  return render(<RouterProvider router={router} />);
}

/** 제안 검토 창을 열고 그 창을 돌려준다 */
export async function openReview(client = createQueryClient()) {
  const screen = await renderBanner(client);
  await screen.getByRole('button', { name: '제안 검토' }).click();
  return screen.getByRole('dialog');
}
