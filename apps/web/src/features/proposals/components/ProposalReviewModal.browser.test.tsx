import type { DocumentProposalItem } from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ProposalReviewModal } from '@/features/proposals/components/ProposalReviewModal';
import {
  DOC_ID,
  seedProposals,
} from '@/features/proposals/testing/proposal-seed';
import { createQueryClient } from '@/shared/query/query-client';

const MODAL_HEIGHT = 680;
const VIEWPORT_MARGIN = 32;
const LONG_TEXT = Array.from({ length: 60 }, (_, i) => `${i + 1}번째 줄`).join(
  '\n',
);

const [first] = seedProposals().items;
const proposal: DocumentProposalItem = {
  ...first!,
  changes: ['개요', '목표', '범위'].map((targetLabel) => ({
    opKind: 'create',
    label: 'PRD 절 작성',
    targetLabel,
    after: '1번째 줄 2번째 줄…',
    detail: { before: null, after: LONG_TEXT },
  })),
};

async function renderModal(onClose = () => {}) {
  const client = createQueryClient();
  const root = createRootRoute();
  const route = createRoute({
    getParentRoute: () => root,
    path: '/$ws/$projectKey',
    component: () => (
      <QueryClientProvider client={client}>
        <ProposalReviewModal
          documentId={DOC_ID}
          initialTab="proposals"
          proposals={[proposal]}
          changes={[]}
          onClose={onClose}
        />
      </QueryClientProvider>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ['/polaris/ATLAS'] }),
  });
  return render(<RouterProvider router={router} />);
}

const heightOf = (element: Element) =>
  Math.round(element.getBoundingClientRect().height);

beforeEach(async () => {
  await page.viewport(1280, 900);
});

describe('제안 검토 창 크기 (C14-2 · C14-3)', () => {
  it('많이 펼쳐도 창 높이는 그대로고 변경 목록만 스크롤되어 제목과 수락 · 거절이 늘 보인다', async () => {
    const screen = await renderModal();
    const dialog = screen.getByRole('dialog');
    await expect.element(dialog).toBeVisible();
    expect(heightOf(dialog.element())).toBe(MODAL_HEIGHT);

    for (const name of ['개요', '목표', '범위']) {
      await dialog.getByRole('button', { name: new RegExp(name) }).click();
    }
    expect(heightOf(dialog.element())).toBe(MODAL_HEIGHT);
    const list = dialog.getByRole('list', { name: '변경 목록' });
    const { scrollHeight, clientHeight } = list.element();
    expect(scrollHeight).toBeGreaterThan(clientHeight);

    list.element().scrollTo({ top: scrollHeight });
    await expect
      .element(dialog.getByRole('button', { name: '제안 수락' }))
      .toBeInViewport({ ratio: 1 });
    await expect
      .element(dialog.getByRole('button', { name: '제안 거절' }))
      .toBeInViewport({ ratio: 1 });
    await expect
      .element(dialog.getByText(proposal.intent).last())
      .toBeInViewport({ ratio: 1 });
  });

  it('화면이 낮으면 창을 화면 안에 맞춘다', async () => {
    const height = 500;
    await page.viewport(1280, height);
    const screen = await renderModal();
    const dialog = screen.getByRole('dialog');
    await expect.element(dialog).toBeVisible();
    expect(heightOf(dialog.element())).toBe(height - VIEWPORT_MARGIN);
  });

  it('좁은 화면에서는 창 안을 통째로 스크롤해 수락 버튼까지 닿는다', async () => {
    await page.viewport(390, 600);
    const screen = await renderModal();
    const dialog = screen.getByRole('dialog');
    await dialog.getByRole('button', { name: /개요/ }).click();
    const accept = dialog.getByRole('button', { name: '제안 수락' });
    accept.element().scrollIntoView();
    await expect.element(accept).toBeInViewport({ ratio: 1 });
  });

  it('아래 닫기 버튼 없이 X나 Esc로 닫는다', async () => {
    const onClose = vi.fn();
    const screen = await renderModal(onClose);
    const close = screen
      .getByRole('dialog')
      .getByRole('button', { name: '닫기' });
    await expect.element(close).toBeVisible();
    expect(close.elements()).toHaveLength(1);
    await close.click();
    expect(onClose).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => onClose.mock.calls.length).toBe(2);
  });
});
