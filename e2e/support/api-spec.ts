import { expect, type Locator, type Page } from '@playwright/test';

export type ApiSpecTab = '엔드포인트' | '공용 스키마';

/** 고른 엔드포인트 · 공용 스키마의 상세 */
export const apiItem = (page: Page, name: string) =>
  page.getByRole('article', { name, exact: true });

export const openApiTab = (page: Page, name: ApiSpecTab) =>
  page.getByRole('tab', { name }).click();

async function createItem(page: Page, title: string, name: string) {
  const dialog = page.getByRole('dialog', { name: title });
  await dialog.getByRole('textbox').fill(name);
  await dialog.getByRole('button', { name: '만들기' }).click();
  await expect(dialog).toBeHidden();
}

/** `POST /saves`를 만들고 그 상세를 돌려준다 */
export async function addEndpoint(
  page: Page,
  method: string,
  path: string,
): Promise<Locator> {
  const title = '새 엔드포인트';
  await page.getByRole('button', { name: title }).click();
  await page
    .getByRole('dialog', { name: title })
    .getByRole('combobox', { name: '메서드' })
    .click();
  await page.getByRole('option', { name: method, exact: true }).click();
  await createItem(page, title, path);
  const endpoint = apiItem(page, `${method} ${path}`);
  await expect(endpoint).toBeVisible();
  return endpoint;
}

/** 공용 스키마를 만들고 그 상세를 돌려준다 */
export async function addSchema(page: Page, name: string): Promise<Locator> {
  await page.getByRole('button', { name: '새 스키마' }).click();
  await createItem(page, '새 공용 스키마', name);
  const schema = apiItem(page, name);
  await expect(schema).toBeVisible();
  return schema;
}

/** 표에 한 줄을 더하고 이름을 쓴다(필드 · 매개변수 · 응답 번호) */
export async function addLine(
  item: Locator,
  label: '필드 추가' | '매개변수 추가' | '응답 추가',
  name: string,
): Promise<void> {
  await item.getByRole('button', { name: label }).click();
  const input = item.locator('input:focus');
  await input.fill(name);
  await input.press('Enter');
}
