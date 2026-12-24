import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { useState } from 'react';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { FR_1, seedStores, store } from '@/editors/links/testing/planning-hub';
import { useFollowRequest } from '@/features/planning-document/hooks/use-follow-request';

const RECEIVE = '내용 받기';

it('내용을 받기 전에는 주소의 항목을 보지 않고, 받은 뒤에 연다', async () => {
  seedStores();
  const received = store('prd');
  const before = store('ia');

  function Page() {
    const [loaded, setLoaded] = useState(false);
    const { request, missing } = useFollowRequest(
      loaded ? received : before,
      loaded,
    );
    return (
      <>
        <button type="button" onClick={() => setLoaded(true)}>
          {RECEIVE}
        </button>
        <output>{missing ? '삭제됨' : (request?.itemId ?? '없음')}</output>
      </>
    );
  }
  const router = createRouter({
    routeTree: createRootRoute({ component: Page }),
    history: createMemoryHistory({ initialEntries: [`/?anchor=${FR_1}`] }),
  });
  const screen = await render(<RouterProvider router={router} />);
  await expect.element(screen.getByText('없음')).toBeVisible();
  expect(router.state.location.search).toEqual({ anchor: FR_1 });
  await screen.getByRole('button', { name: RECEIVE }).click();
  await expect.element(screen.getByText(FR_1)).toBeVisible();
});
