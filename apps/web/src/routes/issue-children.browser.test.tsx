import { afterEach, describe, expect, it, vi } from 'vitest';
import { seedIssue } from '@/shared/testing/fake-issues';
import { useViewport } from '@/shared/testing/viewport';
import {
  ISSUE_PATH,
  stubIssueDetail,
} from '@/routes/testing/issue-detail-fakes';
import { renderAt } from '@/routes/testing/render-route';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('이슈 상세의 하위 이슈 줄(E04)', () => {
  useViewport({ width: 1280, height: 800 });

  it('누르기 전에는 개수만 보이고, 누르면 목록과 만들기 · 연결이 보인다', async () => {
    const { store } = stubIssueDetail();
    const child = seedIssue(store, 'ATLAS', { title: '하위 작업' });
    const { number, key, title, status } = child;
    store.issues[0]!.children = [{ number, key, title, status }];
    const { screen } = await renderAt(ISSUE_PATH);
    const row = screen.getByRole('button', { name: '하위 이슈: 1개' });
    await expect.element(row).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '하위 이슈 만들기' }))
      .not.toBeInTheDocument();

    await row.click();
    const panel = screen.getByRole('dialog', { name: '하위 이슈' });
    await expect
      .element(panel.getByRole('link', { name: `${key} 하위 작업` }))
      .toBeVisible();
    await expect
      .element(panel.getByRole('combobox', { name: '하위 이슈 연결' }))
      .toBeVisible();
  });

  it('만들기를 누르면 새 이슈 창이 열린다', async () => {
    stubIssueDetail();
    const { screen } = await renderAt(ISSUE_PATH);
    await screen.getByRole('button', { name: '하위 이슈: 없음' }).click();
    await screen.getByRole('button', { name: '하위 이슈 만들기' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '새 이슈' }))
      .toBeVisible();
  });

  it('연결에서 고른 이슈를 하위로 잇는다', async () => {
    const { store } = stubIssueDetail();
    seedIssue(store, 'ATLAS', { title: '떨어진 이슈' });
    const { screen } = await renderAt(ISSUE_PATH);
    await screen.getByRole('button', { name: '하위 이슈: 없음' }).click();
    await screen.getByRole('combobox', { name: '하위 이슈 연결' }).click();
    await screen.getByRole('option', { name: 'ATLAS-2 떨어진 이슈' }).click();
    await expect
      .poll(() => store.detail.patches)
      .toEqual([{ version: 1, parentNumber: 1 }]);
  });
});
