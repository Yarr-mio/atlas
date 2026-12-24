import { AFTER_SAVE } from '@/support/after-save.ts';
import { createDevDoc } from '@/support/dev-docs.ts';
import { expect, test } from '@/support/fixtures.ts';
import { expectInboxCount, INBOX_EMPTY, openInbox } from '@/support/inbox.ts';
import {
  addLink,
  addRequirement,
  assignDev,
  linkPanel,
  openPlanning,
  PlanningKind,
} from '@/support/planning.ts';
import {
  fillNotes,
  newVersionButton,
  openNewVersion,
  openVersions,
  recipients,
  submitTag,
  versionLine,
  versionRow,
} from '@/support/versions.ts';
import type { Page } from '@playwright/test';

const DEV_DOC = '회원 설계';
const NOTES = {
  summary: '이메일 인증을 더함',
  reason: '가짜 가입을 막으려고',
};
const IMPACT = '인증 메일 때문에 3일 늦어짐';
const RESTORE_REASON = '출시 범위를 줄임';

const requirementName = (page: Page, row: number) =>
  page.getByRole('textbox', { name: `${row}행 기능` });

test.describe('기획 변경 전달 (5절 인수 사례)', () => {
  test('연결 → 태그 → 알림 → 응답 → 확인 n/m → 복원을 두 사람이 이어서 한다', async ({
    page,
    request,
    user,
    project,
    teammate,
  }) => {
    test.slow();
    const dev = teammate.page;
    await createDevDoc(request, user.token, project, DEV_DOC);

    await test.step('FR-01에 개발 담당과 개발 문서를 달고 첫 태그를 노트 없이 단다 (AC-CD-07)', async () => {
      await openPlanning(page, project, PlanningKind.Prd);
      await addRequirement(page, '회원 가입');
      await assignDev(page, teammate.user.name);
      await addLink(linkPanel(page), DEV_DOC, new RegExp(DEV_DOC));
      await openPlanning(dev, project, PlanningKind.Prd);
      await expect(requirementName(dev, 1)).toHaveValue('회원 가입');
      await expect(newVersionButton(page)).toBeEnabled(AFTER_SAVE);
      await expect(versionLine(page)).toHaveCount(0);
      await submitTag(await openNewVersion(page));
      await expect(versionLine(page)).toHaveText('버전v1.0.0승인 전');
      await expect(newVersionButton(page)).toBeDisabled();
    });

    await test.step('태그 전 편집은 알리지 않아 첫 태그의 1건만 와 있고, 확인하면 비워진다 (AC-CD-01)', async () => {
      await expectInboxCount(dev, 1);
      const inbox = await openInbox(dev);
      await inbox
        .getByRole('listitem', { name: 'PRD v1.0.0 · FR-01 회원 가입' })
        .getByRole('button', { name: '확인함' })
        .click();
      await expect(inbox.getByText(INBOX_EMPTY)).toBeVisible(AFTER_SAVE);
      await dev.keyboard.press('Escape');
      await expectInboxCount(dev, 0);
    });

    await test.step('고치면 변경 중이 되고, 번호 · 노트가 맞아야 태그를 달 수 있다 (AC-CD-02 · 09)', async () => {
      await requirementName(page, 1).fill('이메일 회원 가입');
      await expect(versionLine(page)).toHaveText(
        '버전v1.0.0에서 변경 중승인 전',
        AFTER_SAVE,
      );
      await requirementName(dev, 1).fill('이메일 인증 회원 가입');
      await expect(requirementName(page, 1)).toHaveValue(
        '이메일 인증 회원 가입',
      );
      const dialog = await openNewVersion(page);
      const label = dialog.getByRole('textbox', { name: '버전 번호' });
      const submit = dialog.getByRole('button', { name: '태그 달기' });
      await fillNotes(dialog, NOTES);
      await expect(submit).toBeEnabled();
      await label.fill('0.9.0');
      await expect(dialog.getByText('v1.0.0보다 커야 합니다')).toBeVisible();
      await expect(submit).toBeDisabled();
      await label.fill('1.1.0');
      await fillNotes(dialog, { ...NOTES, reason: '' });
      await expect(submit).toBeDisabled();
      await fillNotes(dialog, NOTES);
      await expect(recipients(dialog)).toContainText(teammate.user.name);
      await submitTag(dialog);
    });

    await test.step('방금 동료가 고친 것까지 태그되어 변경 없음이 된다 (AC-CD-08)', async () => {
      await expect(versionLine(page)).toHaveText('버전v1.1.0승인 전');
      await expect(newVersionButton(page)).toBeDisabled();
    });

    await test.step('개발 담당이 노트와 바뀐 곳을 보고 일정 영향을 답한다 (AC-CD-03 · 05)', async () => {
      await expectInboxCount(dev, 1);
      const notice = (await openInbox(dev)).getByRole('listitem', {
        name: 'PRD v1.1.0 · FR-01 이메일 인증 회원 가입',
      });
      await expect(notice).toContainText('승인 전');
      await expect(notice).toContainText(NOTES.summary);
      await expect(notice).toContainText(`이유: ${NOTES.reason}`);
      await notice.getByRole('button', { name: '변경 보기' }).click();
      const compare = dev.getByRole('dialog', { name: '버전 비교' });
      await expect(
        compare.getByRole('listitem', {
          name: '변경 FR-01 · 이메일 인증 회원 가입',
        }),
      ).toBeVisible();
      await openPlanning(dev, project, PlanningKind.Prd);
      await expectInboxCount(dev, 1);

      const inbox = await openInbox(dev);
      await inbox.getByRole('button', { name: '일정 영향 있음' }).click();
      await inbox.getByRole('textbox', { name: '일정 영향 메모' }).fill(IMPACT);
      await inbox.getByRole('button', { name: '보내기' }).click();
      await expect(inbox.getByText(INBOX_EMPTY)).toBeVisible(AFTER_SAVE);
      await dev.keyboard.press('Escape');
    });

    await test.step('기획 담당이 일정 영향을 받고, 열면 버전별 확인 n/m과 메모가 보인다 (AC-CD-05 · 17)', async () => {
      await expectInboxCount(page, 1);
      const inbox = await openInbox(page);
      await inbox.getByRole('button', { name: /일정 영향/ }).click();
      const versions = page.getByRole('dialog', { name: '버전', exact: true });
      const row = versionRow(versions, 'v1.1.0');
      await expect(
        row.getByRole('region', { name: 'v1.1.0 변경 알림 1명' }),
      ).toContainText(`메모 · ${IMPACT}`);
      await expect(row.getByRole('button')).toHaveText([
        '확인 1/1',
        '비교',
        '노트 수정',
      ]);
      await expect(
        versionRow(versions, 'v1.0.0').getByRole('button', {
          name: 'v1.0.0 확인 1/1',
        }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(versions).toBeHidden();
      await expectInboxCount(page, 0);
    });

    await test.step('변경 중에 v1.0.0으로 복원하면 경고 뒤 내용이 돌아가고 태그는 남는다 (AC-CD-10)', async () => {
      await requirementName(page, 1).fill('버릴 이름');
      await expect(versionLine(page)).toContainText(
        'v1.1.0에서 변경 중',
        AFTER_SAVE,
      );
      const versions = await openVersions(page);
      await versionRow(versions, 'v1.0.0')
        .getByRole('button', { name: 'v1.0.0으로 복원' })
        .click();
      const confirm = page.getByRole('dialog', {
        name: 'v1.0.0으로 복원할까요?',
      });
      await expect(confirm.getByRole('alert')).toContainText(
        '태그를 달지 않은 변경은 사라집니다',
      );
      await expect(recipients(confirm)).toContainText(teammate.user.name);
      await confirm
        .getByRole('textbox', { name: '복원 사유 (선택)' })
        .fill(RESTORE_REASON);
      await confirm.getByRole('button', { name: '복원', exact: true }).click();
      await expect(confirm).toBeHidden(AFTER_SAVE);
      await expect(versionRow(versions, 'v1.0.0')).toContainText('현재');
      await expect(versionRow(versions, 'v1.1.0')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(versions).toBeHidden();
      await expect(versionLine(page)).toHaveText('버전v1.0.0승인 전');
      await expect(requirementName(page, 1)).toHaveValue('회원 가입');
      await expect(requirementName(dev, 1)).toHaveValue('회원 가입');
    });

    await test.step('개발 담당에게 되돌림 알림이 가고, 확인하면 복원 알림이 따로 세어진다 (AC-CD-10)', async () => {
      await expectInboxCount(dev, 1);
      const inbox = await openInbox(dev);
      const notice = inbox.getByRole('listitem', {
        name: 'PRD v1.1.0 → v1.0.0으로 되돌림 · FR-01 회원 가입',
      });
      await expect(notice).toContainText(`사유: ${RESTORE_REASON}`);
      const versions = await openVersions(page);
      const count = versionRow(versions, 'v1.0.0').getByRole('button', {
        name: /복원 · 확인/,
      });
      await expect(count).toHaveText('복원 · 확인 0/1');
      await notice.getByRole('button', { name: '확인함' }).click();
      await expect(count).toHaveText('복원 · 확인 1/1', AFTER_SAVE);
      await page.keyboard.press('Escape');
      await expect(versions).toBeHidden();
    });

    await test.step('담당 없는 FR만 고치면 다음 번호를 1.1.1부터 제안하고 아무에게도 알리지 않는다 (AC-CD-11 · 13)', async () => {
      await addRequirement(page, '회원 탈퇴');
      await expect(versionLine(page)).toContainText(
        'v1.0.0에서 변경 중',
        AFTER_SAVE,
      );
      const dialog = await openNewVersion(page);
      await expect(
        dialog.getByRole('group', { name: '제안 번호' }).getByRole('button'),
      ).toHaveText(['1.1.1', '1.2.0', '2.0.0']);
      await expect(recipients(dialog)).toContainText('알림 받을 사람 없음');
      await fillNotes(dialog, NOTES);
      await submitTag(dialog);
      const versions = await openVersions(page);
      const row = versionRow(versions, 'v1.2.0');
      await expect(row).toContainText('현재');
      await expect(row.getByRole('button', { name: /확인/ })).toHaveCount(0);
      await dev.reload();
      await expect((await openInbox(dev)).getByText(INBOX_EMPTY)).toBeVisible();
    });
  });
});
