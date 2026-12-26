import { randomBytes } from 'node:crypto';
import { deliverEmailCode } from '@/support/email-code.ts';
import { expect, test } from '@/support/fixtures.ts';

const SUFFIX_BYTES = 4;

test.describe('공개 가입 (PUBLIC_SIGNUP=true)', () => {
  test('초대 없이 인증번호로 가입 → 팀 만들기 → 첫 프로젝트 화면까지 간다 (AC-8 · AC-9)', async ({
    page,
  }) => {
    const suffix = randomBytes(SUFFIX_BYTES).toString('hex');
    const email = `e2e-signup-${suffix}@example.com`;
    const slug = `e2e-${suffix}`;
    const projectKey = `S${suffix.toUpperCase()}`;
    const code = await deliverEmailCode(page, email);

    await page.goto('/login');
    await page.getByRole('button', { name: '이메일로 계속하기' }).click();
    await page.getByLabel('이메일').fill(email);
    await page.getByRole('button', { name: '인증번호 받기' }).click();
    await page.getByLabel('인증번호 1번째 자리').fill(code);
    await page.getByRole('button', { name: '확인' }).click();

    await expect(page).toHaveURL('/w/new');
    await expect(
      page.getByRole('heading', { name: '팀 만들기' }),
    ).toBeVisible();
    await page.getByLabel('이름').fill('새 팀');
    await page.getByLabel('주소').fill(slug);
    await page.getByRole('button', { name: '만들기' }).click();

    await expect(page).toHaveURL(`/w/${slug}/projects`);
    await expect(page.getByText('아직 프로젝트가 없습니다.')).toBeVisible();
    await page.getByRole('link', { name: '새 프로젝트' }).click();
    await page.getByLabel('이름').fill('첫 프로젝트');
    await page.getByLabel('키').fill(projectKey);
    await page.getByRole('button', { name: '만들기' }).click();

    await expect(page).toHaveURL(`/w/${slug}/p/${projectKey}/planning/prd`);
    await expect(page.getByRole('heading', { name: 'PRD' })).toBeVisible();
  });
});
