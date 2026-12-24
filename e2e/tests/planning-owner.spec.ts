import { AFTER_SAVE } from '@/support/after-save.ts';
import { expect, test } from '@/support/fixtures.ts';
import { expectInboxCount, openInbox } from '@/support/inbox.ts';
import {
  addRequirement,
  assignDev,
  openPlanning,
  PlanningKind,
} from '@/support/planning.ts';
import { addApprover, type TestProject } from '@/support/project.ts';
import {
  openNewVersion,
  openVersions,
  submitTag,
  versionLine,
  versionRow,
} from '@/support/versions.ts';
import type { Page } from '@playwright/test';

const IMPACT = '인증 메일 때문에 3일 늦어짐';
const REVOKE_REASON = '범위를 다시 봄';

/** PRD에 `회원 가입`(FR-01, 개발 담당 name)을 두고 노트 없이 v1.0.0을 단다 */
async function tagFirstVersion(
  page: Page,
  project: TestProject,
  name: string,
): Promise<void> {
  await openPlanning(page, project, PlanningKind.Prd);
  await addRequirement(page, '회원 가입');
  await assignDev(page, name);
  await submitTag(await openNewVersion(page));
  await expect(versionLine(page)).toHaveText('버전v1.0.0승인 전');
}

test.describe('기획 담당 · 승인자', () => {
  test('기획 담당을 바꾸면 동료 화면에 바로 보이고, 일정 영향은 바뀐 담당이 받는다 (CD-2 · CD-24)', async ({
    page,
    project,
    user,
    teammate,
  }) => {
    const other = teammate.page;
    await openPlanning(other, project, PlanningKind.Prd);
    await openPlanning(page, project, PlanningKind.Prd);
    await page.getByRole('button', { name: `담당 ${user.name}` }).click();
    await page
      .getByRole('listbox', { name: '기획 담당 고르기' })
      .getByRole('option', { name: new RegExp(teammate.user.name) })
      .click();
    await expect(
      other.getByRole('button', { name: `담당 ${teammate.user.name}` }),
    ).toBeVisible(AFTER_SAVE);

    await addRequirement(other, '회원 가입');
    await assignDev(other, user.name);
    await submitTag(await openNewVersion(other));
    await expectInboxCount(page, 1);
    const inbox = await openInbox(page);
    await inbox.getByRole('button', { name: '일정 영향 있음' }).click();
    await inbox.getByRole('textbox', { name: '일정 영향 메모' }).fill(IMPACT);
    await inbox.getByRole('button', { name: '보내기' }).click();
    await expectInboxCount(other, 1);
    await expect(await openInbox(other)).toContainText(IMPACT);
  });

  test('승인자만 승인하고, 이유를 써야 취소한다. 기획 담당에게 둘 다 간다 (AC-CD-14 ~ 16)', async ({
    page,
    request,
    user,
    project,
    teammate,
  }) => {
    const approver = teammate.page;
    await addApprover(request, user.token, project, teammate.user.id);
    await tagFirstVersion(page, project, teammate.user.name);

    const mine = versionRow(await openVersions(page), 'v1.0.0');
    await expect(mine).toContainText('승인 전');
    await expect(mine.getByRole('button', { name: /승인/ })).toHaveCount(0);

    await openPlanning(approver, project, PlanningKind.Prd);
    const row = versionRow(await openVersions(approver), 'v1.0.0');
    await row.getByRole('button', { name: 'v1.0.0 승인' }).click();
    await expect(mine).toContainText('승인됨', AFTER_SAVE);
    await expect(mine).toContainText(teammate.user.name);

    await row.getByRole('button', { name: 'v1.0.0 승인 취소' }).click();
    const revoke = approver.getByRole('dialog', {
      name: 'v1.0.0 승인을 취소할까요?',
    });
    const submit = revoke.getByRole('button', { name: '승인 취소' });
    await expect(submit).toBeDisabled();
    await revoke
      .getByRole('textbox', { name: '취소 이유' })
      .fill(REVOKE_REASON);
    await submit.click();
    await expect(revoke).toBeHidden(AFTER_SAVE);
    await expect(mine).toContainText('승인 전');
    await expect(mine).toContainText(REVOKE_REASON);

    await page.keyboard.press('Escape');
    await expectInboxCount(page, 2);
    const inbox = await openInbox(page);
    await expect(inbox).toContainText('PRD v1.0.0 승인 취소');
    await expect(inbox).toContainText(`이유: ${REVOKE_REASON}`);
  });
});
