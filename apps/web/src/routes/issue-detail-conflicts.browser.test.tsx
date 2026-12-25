import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeIssues } from '@/shared/testing/fake-issues';
import { useViewport } from '@/shared/testing/viewport';
import {
  HANEUL,
  ISSUE_PATH,
  JIEUN,
  stubIssueDetail,
} from '@/routes/testing/issue-detail-fakes';
import { renderAt } from '@/routes/testing/render-route';

let store: FakeIssues;

beforeEach(() => {
  store = stubIssueDetail().store;
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** 속성 저장이 version 충돌일 때(#310 리뷰 막음 1): 목록 칸은 지금 값에 더하기 · 빼기를 다시 적용한다 */
describe('이슈 속성 충돌', () => {
  useViewport({ width: 1280, height: 800 });

  it('담당: 남이 지은을 먼저 더했어도 내가 더한 하늘과 함께 남는다(충돌 뒤 지금 값에 다시 적용)', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const panel = screen.getByRole('complementary', { name: '이슈 속성' });
    store.detail.conflicts.push({
      assignees: [{ userId: JIEUN.id, name: JIEUN.name }],
    });
    await panel.getByRole('button', { name: '담당 추가' }).click();
    await screen.getByRole('option', { name: '하늘' }).click();

    await expect
      .poll(() => store.detail.patches)
      .toEqual([
        { version: 1, assigneeIds: [HANEUL.id] },
        { version: 2, assigneeIds: [JIEUN.id, HANEUL.id] },
      ]);
    await expect
      .element(panel.getByRole('button', { name: '지은 담당에서 빼기' }))
      .toBeVisible();
    await expect
      .element(panel.getByRole('button', { name: '하늘 담당에서 빼기' }))
      .toBeVisible();
  });

  it('라벨: 남이 api를 먼저 붙였어도 내가 붙인 ui와 함께 남는다', async () => {
    const api = {
      id: crypto.randomUUID(),
      name: 'api',
      color: 'info' as const,
    };
    const ui = {
      id: crypto.randomUUID(),
      name: 'ui',
      color: 'review' as const,
    };
    store.labels.push(api, ui);
    const { screen } = await renderAt(ISSUE_PATH);
    store.detail.conflicts.push({ labels: [api] });
    await screen.getByRole('button', { name: '라벨 고르기' }).click();
    await screen.getByRole('checkbox', { name: 'ui' }).click();

    await expect
      .poll(() => store.detail.patches)
      .toEqual([
        { version: 1, labelIds: [ui.id] },
        { version: 2, labelIds: [api.id, ui.id] },
      ]);
  });

  it('속성: 다시 보낸 것도 충돌이면 더 보내지 않고 지금 값과 알림을 보인다', async () => {
    const { screen } = await renderAt(ISSUE_PATH);
    const panel = screen.getByRole('complementary', { name: '이슈 속성' });
    store.detail.conflicts.push({ priority: 'low' }, { priority: 'urgent' });
    await panel.getByRole('button', { name: /^우선순위: / }).click();
    await screen.getByRole('menuitemradio', { name: '높음' }).click();

    await expect
      .element(panel.getByText(/다른 사람이 먼저 바꿔서 저장하지 않았습니다/))
      .toBeVisible();
    await expect
      .element(panel.getByRole('button', { name: /^우선순위: / }))
      .toHaveTextContent('긴급');
    expect(store.detail.patches).toHaveLength(2);
  });
});
