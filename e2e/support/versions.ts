import { expect, type Locator, type Page } from '@playwright/test';
import { AFTER_SAVE } from '@/support/after-save.ts';
import { moreMenuItem } from '@/support/planning.ts';

export interface VersionNotes {
  readonly summary: string;
  readonly reason: string;
}

/** 문서 머리의 `새 버전`(버전 목록 창이 닫혀 있을 때) */
export const newVersionButton = (page: Page) =>
  page.getByRole('button', { name: '새 버전' });

/** 문서 머리의 버전 줄(CD-11 · CD-30): 버전 표시 뒤에 승인 배지가 붙는다 */
export const versionLine = (page: Page) =>
  page.getByRole('paragraph').filter({ hasText: /^버전v/ });

/** 새 버전 창(C13-1)을 연다. `새 버전`은 저장된 변경이 있어야 켜진다 */
export async function openNewVersion(page: Page): Promise<Locator> {
  await newVersionButton(page).click();
  const dialog = page.getByRole('dialog', { name: '새 버전' });
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function fillNotes(
  dialog: Locator,
  { summary, reason }: VersionNotes,
): Promise<void> {
  await dialog.getByRole('textbox', { name: '무엇을 바꿨나' }).fill(summary);
  await dialog.getByRole('textbox', { name: '왜 바꿨나' }).fill(reason);
}

/** 새 버전 창에서 `태그 달기`를 누르고 창이 닫힐 때까지 기다린다 */
export async function submitTag(dialog: Locator): Promise<void> {
  await dialog.getByRole('button', { name: '태그 달기' }).click();
  await expect(dialog).toBeHidden(AFTER_SAVE);
}

/** 새 버전 · 복원 창의 "알림 받을 사람" 줄(CD-25) */
export const recipients = (dialog: Locator) =>
  dialog.getByRole('region', { name: '알림 받을 사람' });

/** `⋯` → `버전`: 버전 목록 창(C13) */
export async function openVersions(page: Page): Promise<Locator> {
  await (await moreMenuItem(page, '버전')).click();
  const dialog = page.getByRole('dialog', { name: '버전', exact: true });
  await expect(dialog).toBeVisible();
  return dialog;
}

export const versionRow = (dialog: Locator, name: string) =>
  dialog.getByRole('listitem', { name, exact: true });
