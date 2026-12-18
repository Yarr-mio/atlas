import { ensureSchemaVersion } from '@polaris/doc-model';
import { expect } from 'vitest';
import { page, type Locator } from 'vitest/browser';
import * as Y from 'yjs';

export function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

export const cardsOf = (screen: Locator) =>
  screen.getByRole('list', { name: '화면 카드' }).getByRole('article');

export const cardNames = (screen: Locator) =>
  cardsOf(screen)
    .elements()
    .map((card) => card.getAttribute('aria-label'));

export const filterOf = (screen: Locator) =>
  screen.getByRole('combobox', { name: '기능 · 요구사항' });

export async function chooseFilter(screen: Locator, option: string) {
  await filterOf(screen).click();
  await page.getByRole('option', { name: option }).click();
}

/** 카드의 `＋ 기능 연결`을 열고 그 창을 돌려준다 */
export async function openPicker(card: Locator, name: string) {
  await card.getByRole('button', { name: '기능 연결' }).click();
  const picker = page.getByRole('dialog', { name: `${name} 기능 연결` });
  await expect.element(picker).toBeVisible();
  return picker;
}
