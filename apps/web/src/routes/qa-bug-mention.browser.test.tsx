import { mentionToken } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import {
  BUG_AT,
  BUG_PATH,
  bugDetail,
  DEV,
  ME,
  stubBugDetail,
} from '@/routes/testing/qa-bug-stub';
import { PROJECT_PATH } from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';

const DETAIL = `${PROJECT_PATH}/qa/bugs/BUG-12`;
const TOKEN = mentionToken(DEV.name, DEV.userId);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('기록의 멘션', () => {
  useViewport({ width: 1280, height: 800 });

  it('@로 팀원을 찾아 고르면 사용자 id로 저장하고 기록에 강조한다', async () => {
    const calls = stubBugDetail(bugDetail(), (item, call) => ({
      ...item,
      activities: [
        {
          id: '0193f6b0-0000-7000-8000-000000000101',
          actor: ME,
          via: null,
          body: (call.body as { body: string }).body,
          detail: null,
          createdAt: BUG_AT,
        },
      ],
    }));
    const { screen } = await renderAt(DETAIL);
    const input = screen.getByRole('textbox', { name: '기록 남기기' });
    await input.click();
    await userEvent.keyboard('@');
    const list = screen.getByRole('listbox', { name: '멘션할 팀원' });
    await expect
      .element(list.getByRole('option', { name: /지은/ }))
      .toBeVisible();
    await expect
      .element(list.getByRole('option', { name: /하늘/ }))
      .not.toBeInTheDocument();
    const box = list.element().getBoundingClientRect();
    expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(box.top).toBeGreaterThanOrEqual(0);

    await userEvent.keyboard('민석');
    await expect
      .element(list.getByRole('option', { name: /지은/ }))
      .not.toBeInTheDocument();
    await list.getByRole('option', { name: /민석/ }).click();
    await expect.element(input).toHaveValue(`@${DEV.name} `);
    await userEvent.keyboard('재현 절차 확인');
    await screen.getByRole('button', { name: '등록' }).click();
    await expect.element(input).toHaveValue('');
    expect(calls).toContainEqual({
      method: HttpMethod.Post,
      path: `${BUG_PATH}/comments`,
      body: { body: `${TOKEN} 재현 절차 확인` },
    });
    const mention = screen.getByText(`@${DEV.name}`);
    await expect.element(mention).toBeVisible();
    await expect.element(mention).toHaveClass('text-text-accent');
  });
});
