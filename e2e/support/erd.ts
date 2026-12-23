import { expect, type Locator, type Page } from '@playwright/test';

/** 빈 ERD에 DBML 파일을 가져와 반영한다 */
export async function importDbml(page: Page, dbml: string): Promise<void> {
  await page.getByLabel('DBML · Prisma 파일').setInputFiles({
    name: 'atlas.dbml',
    mimeType: 'text/plain',
    buffer: Buffer.from(dbml),
  });
  const dialog = page.getByRole('dialog', { name: 'DBML · Prisma 가져오기' });
  await dialog.getByRole('button', { name: '반영' }).click();
  await expect(dialog).toBeHidden();
}

/** `관계 연결`로 두 컬럼(`테이블.컬럼`)을 차례로 골라 잇고, 열린 관계선 속성을 돌려준다 */
export async function relateColumns(
  page: Page,
  from: string,
  to: string,
): Promise<Locator> {
  await page.getByRole('button', { name: '관계 연결' }).click();
  await page.getByRole('button', { name: `${from} 시작으로 고르기` }).click();
  await page.getByRole('button', { name: `${to} 대상으로 고르기` }).click();
  const panel = page.getByRole('complementary', { name: '관계선 속성' });
  await expect(panel).toBeVisible();
  return panel;
}
