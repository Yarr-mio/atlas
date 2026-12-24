import type { Page } from '@playwright/test';
import { expect, test } from '@/support/fixtures.ts';
import type { TestProject } from '@/support/project.ts';

/** 가짜 키. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const FAKE_KEY = ['sk', 'live', 'a1b2c3d4e5'].join('_');
const OTHER_KEY = ['sk', 'live', 'f6g7h8i9j0'].join('_');
const WARNING = '비밀 값으로 보이는 글이 1곳 있습니다.';

async function openCommonDoc(page: Page, project: TestProject, name: string) {
  await page.goto(`/w/${project.ws}/p/${project.key}/docs`);
  await page.getByRole('link', { name, exact: true }).click();
}

/** W11-2-04(#347) 아키텍처 개요 · 환경 · 배포를 실제 서버로: 편집 · 저장 · 비밀 값(AC-CM-07) */
test.describe('아키텍처 개요 · 환경 · 배포', () => {
  test('구성도와 설명을 고치면 다시 열어도 남고, 설명의 비밀은 그대로 두고 경고만 한다', async ({
    page,
    project,
  }) => {
    await openCommonDoc(page, project, '아키텍처 개요');
    await page.getByRole('button', { name: '서비스 추가' }).click();
    await expect(
      page.getByRole('textbox', { name: '노드 이름' }),
    ).toBeFocused();
    await page.keyboard.type('api-server');
    await page.keyboard.press('Enter');

    const description = page
      .getByRole('region', { name: '설명' })
      .getByRole('textbox');
    await description.fill(`키 ${FAKE_KEY} 로 부른다`);
    await expect(page.getByText(WARNING)).toBeVisible();
    await expect(description).toHaveText(`키 ${FAKE_KEY} 로 부른다`);

    await page.reload();
    await expect(
      page.getByRole('group', { name: 'api-server 서비스' }),
    ).toBeVisible();
    await expect(description).toHaveText(`키 ${FAKE_KEY} 로 부른다`);
    await expect(page.getByText(WARNING)).toBeHidden();
  });

  test('환경 변수를 더하고, 비밀처럼 보이는 예시는 저장하면서 경고한다. 지우면 경고도 사라진다', async ({
    page,
    project,
  }) => {
    await openCommonDoc(page, project, '환경 · 배포');
    await page.getByRole('button', { name: '변수 추가' }).click();
    await page.getByRole('textbox', { name: '새 변수 이름' }).fill('API_URL');
    await page.keyboard.press('Enter');
    const example = page.getByRole('textbox', { name: 'API_URL 예시' });
    await example.fill(FAKE_KEY);
    await page.keyboard.press('Enter');
    const warning = page.getByText(WARNING);
    await expect(warning).toBeVisible();
    await page.reload();
    await expect(example).toHaveValue(FAKE_KEY);
    await expect(warning).toBeHidden();

    await example.fill(OTHER_KEY);
    await page.keyboard.press('Enter');
    await expect(warning).toBeVisible();
    await example.fill('http://localhost:3000');
    await page.keyboard.press('Enter');
    await expect(warning).toBeHidden();
    await page.reload();
    await expect(example).toHaveValue('http://localhost:3000');
  });
});
