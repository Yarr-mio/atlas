import { AFTER_SAVE } from '@/support/after-save.ts';
import { expect, test } from '@/support/fixtures.ts';
import { createIssue, issueBoardPath } from '@/support/issues.ts';

/** W13-05(#301) 이슈 보드: 실제 서버로 옮기기 한 번 */
test.describe('이슈 보드 (E01)', () => {
  test('카드를 끌어 다른 열로 옮기면 서버에 남아 새로 고쳐도 그 열에 있다', async ({
    page,
    request,
    user,
    project,
  }) => {
    const first = await createIssue(
      request,
      user.token,
      project,
      '채팅 재연결',
    );
    await createIssue(request, user.token, project, '휴지통 복원');
    await page.goto(issueBoardPath(project));

    const card = page.getByRole('listitem', {
      name: new RegExp(`^${first.key} `),
    });
    const review = page.getByRole('list', { name: 'in_review 카드' });
    await expect(card).toBeVisible();
    await card.dragTo(review);
    await expect(review.getByRole('listitem')).toHaveCount(1);

    await page.reload();
    await expect(
      page
        .getByRole('list', { name: 'in_review 카드' })
        .getByRole('listitem', { name: new RegExp(`^${first.key} `) }),
    ).toBeVisible(AFTER_SAVE);
    await expect(
      page.getByRole('list', { name: 'todo 카드' }).getByRole('listitem'),
    ).toHaveCount(1);
  });
});
