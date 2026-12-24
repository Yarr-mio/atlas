import { expect, test } from '@/support/fixtures.ts';

const DBML = `Table user {
  id uuid [pk]
  email text [not null]
  name text [not null]
}
Table saved_posting {
  id uuid [pk]
  user_id uuid [not null, ref: > user.id]
  memo text
}
`;

/** W11-2-03(#346) 공통 `ERD` 문서를 실제 서버로: 가져오기 · 속성 패널 자리 · 저장 */
test.describe('ERD 편집기', () => {
  test('DBML을 가져와 고치면 다시 열어도 남고, 속성 패널은 문서 패널 자리에 열린다', async ({
    page,
    project,
  }) => {
    await page.goto(`/w/${project.ws}/p/${project.key}/docs`);
    await page.getByRole('link', { name: 'ERD', exact: true }).click();
    await expect(page.getByText('아직 테이블이 없습니다')).toBeVisible();

    await page.getByLabel('DBML · Prisma 파일').setInputFiles({
      name: 'atlas.dbml',
      mimeType: 'text/plain',
      buffer: Buffer.from(DBML),
    });
    await page
      .getByRole('dialog', { name: 'DBML · Prisma 가져오기' })
      .getByRole('button', { name: '반영' })
      .click();
    const count = page.getByText('테이블 2 · 관계 1');
    await expect(count).toBeInViewport({ ratio: 1 });
    await expect(
      page.getByRole('button', { name: '테이블 추가' }),
    ).toBeInViewport({ ratio: 1 });

    const docPanel = page.getByRole('tab', { name: '속성' });
    await expect(docPanel).toBeVisible();
    await page.getByRole('button', { name: '맞춤' }).click();
    await page.getByText('user', { exact: true }).click();
    const panel = page.getByRole('complementary', { name: '테이블 속성' });
    await panel.getByRole('textbox', { name: '테이블 이름' }).fill('member');
    await page.keyboard.press('Enter');
    await expect(docPanel).toBeHidden();
    await panel.getByRole('button', { name: '패널 닫기' }).click();
    await expect(docPanel).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('table', { name: 'member 테이블' }),
    ).toBeVisible();
    await expect(count).toBeVisible();
  });
});
