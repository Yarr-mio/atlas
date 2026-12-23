import { afterEach, beforeEach, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import {
  fakePlanChanges,
  planChange,
  stubPlanChanges,
} from '@/routes/testing/plan-change-stub';
import { renderAt } from '@/routes/testing/render-route';

/** 나중에 받는 받은함 묶음의 주소를 브라우저에서 막는다(배포 뒤 옛 탭 · 끊긴 네트워크 흉내) */
const blockPanel = (urls: string[]) =>
  cdp().send('Network.setBlockedURLs', { urls });

beforeEach(async () => {
  const server = fakePlanChanges();
  server.items = [planChange(server)];
  stubPlanChanges(server);
  await cdp().send('Network.enable');
  await blockPanel(['*/inbox/components/InboxPanel.tsx*']);
});

afterEach(() => blockPanel([]));

it('받은함 묶음을 받지 못하면 받은함 자리에만 알리고, `다시 시도`로 연다', async () => {
  const { screen } = await renderAt('/w/polaris/p/ATLAS/qa/bugs');
  const bell = screen.getByRole('button', { name: /^나에게 온 요청/ });
  await bell.click();
  const inbox = screen.getByRole('dialog', { name: '나에게 온 요청' });
  await expect
    .element(inbox.getByText(/^받은 요청을 열지 못했습니다\./))
    .toBeVisible();
  await expect.element(bell).toBeVisible();

  await blockPanel([]);
  await inbox.getByRole('button', { name: '다시 시도' }).click();
  await expect
    .element(inbox.getByRole('listitem', { name: /FR-01 공고 저장/ }))
    .toBeVisible();
});
