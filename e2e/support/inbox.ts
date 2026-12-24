import { expect, type Locator, type Page } from '@playwright/test';
import { AFTER_SAVE } from '@/support/after-save.ts';

const INBOX = '나에게 온 요청';
/** 목록을 불러온 뒤에만 보이므로 "온 것이 없다"를 이 글로 확인한다 */
export const INBOX_EMPTY = '처리할 요청이 없습니다.';

/** 상단 바 종에 미해결 요청이 count건 보일 때까지 기다린다 */
export async function expectInboxCount(
  page: Page,
  count: number,
): Promise<void> {
  await expect(
    page.getByRole('button', {
      name: count === 0 ? INBOX : `${INBOX} ${count}건`,
      exact: true,
    }),
  ).toBeVisible(AFTER_SAVE);
}

/** 종을 눌러 받은함(C17)을 연다 */
export async function openInbox(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: INBOX }).click();
  const inbox = page.getByRole('dialog', { name: INBOX });
  await expect(inbox).toBeVisible();
  return inbox;
}
