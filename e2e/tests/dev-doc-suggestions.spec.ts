import { AFTER_SAVE } from '@/support/after-save.ts';
import { createDevDoc, devDocPath } from '@/support/dev-docs.ts';
import { expect, test } from '@/support/fixtures.ts';
import {
  type CreatedIssue,
  createIssue,
  issueBoardPath,
} from '@/support/issues.ts';
import {
  addLink,
  addRequirement,
  linkPanel,
  openPlanning,
  PlanningKind,
} from '@/support/planning.ts';
import type { TestProject } from '@/support/project.ts';
import type { Page } from '@playwright/test';

const FOLDER_DOC = '채팅 설계';
const LEAVE = 'FR-01 · 회원 탈퇴';
const LIST = 'FR-02 · 채팅 목록';
const SEND = 'FR-03 · 채팅 보내기';

const newDocPath = ({ ws, key }: TestProject) => `/w/${ws}/p/${key}/docs/new`;

/** 문서 속성 패널 `기획` 줄의 연결 */
const planningLinks = (page: Page) =>
  page.getByRole('region', { name: '연결' });

/** 이슈 상세 연결 탭에서 기획 항목을 잇는다 */
async function linkIssue(
  page: Page,
  project: TestProject,
  { key }: CreatedIssue,
  requirement: string,
): Promise<void> {
  await page.goto(`${issueBoardPath(project)}/${key}`);
  await page.getByRole('tab', { name: /^연결/ }).click();
  await page.getByRole('combobox', { name: '연결 종류' }).click();
  await page.getByRole('option', { name: '기획 항목' }).click();
  await page
    .getByRole('list', { name: '기획 후보' })
    .getByRole('button', { name: new RegExp(requirement) })
    .click();
  await expect(
    page.getByRole('list', { name: '연결', exact: true }),
  ).toContainText(requirement, AFTER_SAVE);
}

/** W12-04(#341)를 실제 서버로: 후보 근거 → 고른 것만 연결 → 기획 쪽에서도 보임 */
test('새 문서 창이 폴더 · 제목 · 브랜치 이슈로 기획 항목을 제안하고, 고른 것만 양쪽에 이어진다 (D-17)', async ({
  page,
  request,
  user,
  project,
}) => {
  test.slow();
  const issue = await createIssue(request, user.token, project, '채팅');
  const doc = await createDevDoc(request, user.token, project, FOLDER_DOC);
  await openPlanning(page, project, PlanningKind.Prd);
  await addRequirement(page, '회원 탈퇴');
  await addRequirement(page, '채팅 목록');
  await addRequirement(page, '채팅 보내기');
  await addLink(linkPanel(page), FOLDER_DOC, new RegExp(FOLDER_DOC));
  await page.goto(devDocPath(project, doc.id));
  await expect(
    planningLinks(page).getByRole('link', { name: `PRD ${SEND}` }),
  ).toBeVisible(AFTER_SAVE);
  await linkIssue(page, project, issue, '채팅 보내기');

  await page.goto(newDocPath(project));
  const dialog = page.getByRole('dialog', { name: '새 문서' });
  const location = dialog.getByRole('combobox', { name: /^위치/ });
  const suggested = dialog
    .getByRole('region', { name: '기획 연결 제안' })
    .getByRole('checkbox');
  const suggestion = (name: string) =>
    dialog.getByRole('checkbox', { name: new RegExp(`^${name}`) });

  await location.click();
  await page.getByRole('option', { name: 'feat/e2e-manage' }).click();
  await dialog.getByRole('textbox', { name: '제목' }).fill('채팅 API');
  await expect(suggested).toHaveCount(2);
  await expect(suggestion(SEND)).toHaveAccessibleName(
    /같은 폴더 문서 1개가 연결\s*제목 일치/,
  );
  await expect(suggestion(SEND)).not.toBeChecked();
  await expect(suggestion(LIST)).toHaveAccessibleName(/제목 일치/);

  await location.click();
  await page.getByRole('option', { name: /새 브랜치 폴더/ }).click();
  await dialog
    .getByRole('textbox', { name: /^브랜치 이름/ })
    .fill(`feat/${issue.key}-chat`);
  await expect(suggestion(SEND)).toHaveAccessibleName(
    new RegExp(`브랜치 이슈 ${issue.key}`),
  );
  await expect(suggestion(SEND)).toBeChecked();
  await expect(suggestion(LIST)).not.toBeChecked();
  await expect(suggestion(LEAVE)).toHaveCount(0);
  await suggestion(LIST).check();
  await dialog.getByRole('button', { name: '만들기' }).click();

  await expect(dialog).toBeHidden(AFTER_SAVE);
  const links = planningLinks(page);
  await expect(links.getByRole('link', { name: `PRD ${SEND}` })).toBeVisible();
  await expect(links.getByRole('link', { name: `PRD ${LIST}` })).toBeVisible();

  await openPlanning(page, project, PlanningKind.Prd);
  const linked = linkPanel(page)
    .getByRole('list', { name: '연결된 개발 문서' })
    .getByRole('listitem');
  for (const [requirement, count] of [
    [LIST, 1],
    [SEND, 2],
    [LEAVE, 0],
  ] as const) {
    const [code] = requirement.split(' · ');
    await page
      .getByRole('row', { name: new RegExp(code!) })
      .getByRole('button', { name: '연결', exact: true })
      .click();
    await expect(linkPanel(page).getByText(requirement)).toBeVisible();
    await expect(linked).toHaveCount(count);
  }
});
