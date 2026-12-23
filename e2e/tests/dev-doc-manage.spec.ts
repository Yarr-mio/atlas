import { AFTER_SAVE } from '@/support/after-save.ts';
import { expect, test } from '@/support/fixtures.ts';
import { createDevDoc, devDocPath } from '@/support/dev-docs.ts';

/** W13-fix2(#279) 문서 머리 `⋯` 메뉴를 실제 서버로: 이름 바꾸기 · 휴지통 · 되돌리기 */
test.describe('개발 문서 `⋯` 메뉴 (W11 결정 3 · 4)', () => {
  test('이름 바꾸기: 새 이름으로 바꾸면 머리 파일명이 바뀐다', async ({
    page,
    request,
    user,
    project,
  }) => {
    const doc = await createDevDoc(request, user.token, project, '채팅 설계');
    await page.goto(devDocPath(project, doc.id));
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText(doc.fileName);

    await page.getByRole('button', { name: '문서 메뉴' }).click();
    await page.getByRole('menuitem', { name: '이름 바꾸기' }).click();
    const dialog = page.getByRole('dialog', { name: '이름 바꾸기' });
    await dialog.getByRole('textbox', { name: '새 이름' }).fill('채팅 결정');
    await dialog.getByRole('button', { name: '바꾸기' }).click();
    await expect(dialog).toBeHidden(AFTER_SAVE);
    await expect(title).toHaveText(
      doc.fileName.replace('채팅-설계', '채팅-결정'),
    );
  });

  test('휴지통으로 옮기면 첫 화면 · 되돌리기, 그사이 같은 이름이 생겼으면 되살린 문서는 `-2`', async ({
    page,
    request,
    user,
    project,
  }) => {
    const doc = await createDevDoc(request, user.token, project, '주간 회의록');
    await page.goto(devDocPath(project, doc.id));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      doc.fileName,
    );

    await page.getByRole('button', { name: '문서 메뉴' }).click();
    await page.getByRole('menuitem', { name: '휴지통으로 옮기기' }).click();
    await page
      .getByRole('dialog', { name: '휴지통으로 옮길까요?' })
      .getByRole('button', { name: '휴지통으로 옮기기' })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/p/${project.key}/docs$`),
      AFTER_SAVE,
    );
    await expect(page.getByText('문서를 휴지통으로 옮겼습니다')).toBeVisible();

    const twin = await createDevDoc(
      request,
      user.token,
      project,
      '주간 회의록',
    );
    expect(twin.fileName).toBe(doc.fileName);
    await page.getByRole('button', { name: '되돌리기' }).click();
    await expect(page.getByText('문서를 휴지통으로 옮겼습니다')).toBeHidden();

    await page.goto(devDocPath(project, doc.id));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      `${doc.fileName}-2`,
      AFTER_SAVE,
    );
  });
});
