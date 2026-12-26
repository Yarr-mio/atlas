import { randomUUID } from 'node:crypto';
import { expect, test } from '@/support/fixtures.ts';
import { logInWithEmail } from '@/support/invited-login.ts';
import { createInviteLink } from '@/support/project.ts';

test.describe('초대받은 사람의 첫 로그인', () => {
  test('초대 링크를 열고 이메일 인증번호로 가입해 수락하면 팀 프로젝트가 보인다 (AC-6 · AC-7 · AC-9)', async ({
    browser,
    request,
    user,
    project,
  }) => {
    const inviteUrl = await createInviteLink(request, user.token, project.ws);
    const context = await browser.newContext();
    const guest = await context.newPage();
    const email = `e2e-guest-${randomUUID()}@example.com`;

    await guest.goto(inviteUrl);
    await expect(guest).toHaveURL('/invite');
    await expect(
      guest.getByRole('heading', { name: 'E2E 팀에 초대되었습니다' }),
    ).toBeVisible();
    await guest.getByRole('button', { name: '초대 수락' }).click();

    await expect(guest).toHaveURL('/login');
    await logInWithEmail(guest, email);

    await expect(guest).toHaveURL('/invite');
    await guest.getByRole('button', { name: '초대 수락' }).click();

    await expect(guest).toHaveURL(`/w/${project.ws}/projects`);
    await expect(
      guest.getByRole('link', { name: `${project.key} E2E 프로젝트` }),
    ).toBeVisible();
    await guest.goto(`/w/${project.ws}/settings?tab=members`);
    await expect(
      guest.getByRole('row').filter({ hasText: email }),
    ).toContainText('member');
    await context.close();
  });
});
