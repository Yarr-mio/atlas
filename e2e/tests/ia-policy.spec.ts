import { expect, test } from '@/support/fixtures.ts';
import {
  addPolicyTable,
  linkPanel,
  openPlanning,
  PlanningKind,
  typePolicyCell,
} from '@/support/planning.ts';
import type { Page } from '@playwright/test';

const IA_PANEL = '관련 요구사항 · 정책';
const ROOT_ITEM = 'E2E 프로젝트 항목';

/** 고른 IA 항목 아래에 하위 항목을 더하고 이름을 붙인다 */
async function addIaChild(page: Page, parent: string, title: string) {
  await page.getByRole('group', { name: parent }).click();
  await linkPanel(page, IA_PANEL)
    .getByRole('button', { name: '하위 항목' })
    .click();
  const name = linkPanel(page, IA_PANEL).getByRole('textbox', {
    name: '항목 이름',
  });
  await name.fill(title);
  await name.press('Enter');
  await expect(
    page.getByRole('group', { name: `${title} 항목` }),
  ).toBeVisible();
}

/** 정책 표 `회원`: A-1 가입 · A-2 탈퇴 */
async function seedMembers(page: Page): Promise<void> {
  await addPolicyTable(page, '회원');
  await typePolicyCell(page, '1행 정책 코드', 'A-1');
  await typePolicyCell(page, '1행 정책명', '가입');
  await page.getByRole('button', { name: '정책 행 추가' }).click();
  await typePolicyCell(page, '2행 정책 코드', 'A-2');
  await typePolicyCell(page, '2행 정책명', '탈퇴');
}

test.describe('AC-PE-05 IA 순서 · 정책 셀 (IA-6 · POL-21)', () => {
  test('IA 순서 버튼을 누르면 순서가 바로 바뀌고 패널이 남는다', async ({
    page,
    project,
  }) => {
    await openPlanning(page, project, PlanningKind.Ia);
    await addIaChild(page, ROOT_ITEM, '공고');
    await addIaChild(page, ROOT_ITEM, '마이페이지');
    const panel = linkPanel(page, IA_PANEL);
    await expect(
      panel.getByRole('button', { name: '순서 뒤로' }),
    ).toBeDisabled();

    await panel.getByRole('button', { name: '순서 앞으로' }).click();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('textbox', { name: '항목 이름' })).toHaveValue(
      '마이페이지',
    );
    await expect(
      panel.getByRole('button', { name: '순서 앞으로' }),
    ).toBeDisabled();
    await expect(
      panel.getByRole('button', { name: '순서 뒤로' }),
    ).toBeEnabled();
  });

  test('정책 셀을 고치면 저장되어 다시 열어도 남는다', async ({
    page,
    project,
  }) => {
    await openPlanning(page, project, PlanningKind.Policy);
    await addPolicyTable(page, '회원');
    await typePolicyCell(page, '1행 정책명', '비밀번호 8자 이상');
    await page.reload();
    await expect(page.getByRole('gridcell', { name: '1행 정책명' })).toHaveText(
      '비밀번호 8자 이상',
    );
  });
});

test.describe('AC-PE-15 같은 표 관계 · CSV 가져오기 · 병합 (POL-8 · POL-10 · POL-22)', () => {
  test.beforeEach(async ({ page, project }) => {
    await openPlanning(page, project, PlanningKind.Policy);
    await seedMembers(page);
  });

  test('`관계 연결`로 같은 표 안 두 행을 잇는다', async ({ page }) => {
    await page
      .getByRole('toolbar', { name: '캔버스 도구' })
      .getByRole('button', { name: '관계 연결' })
      .click();
    await page
      .getByRole('button', { name: '1행 연결점 시작으로 고르기' })
      .click();
    await page
      .getByRole('button', { name: '2행 연결점 대상으로 고르기' })
      .click();
    await expect(page.getByText('표 1 · 표 관계 0 · 행 관계 1')).toBeVisible();
  });

  test('CSV 미리보기에서 겹침 · 잘못된 행을 가르고, 하나는 건너뛰고 하나는 덮어쓴다', async ({
    page,
  }) => {
    await page.getByLabel('CSV 파일').setInputFiles({
      name: '정책.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        '정책 코드,정책명\nA-1,덮어쓴 가입\nA-2,건너뛸 탈퇴\n,\nA-3,휴면\n',
      ),
    });
    const dialog = page.getByRole('dialog', { name: 'CSV 가져오기' });
    await dialog.getByRole('combobox', { name: '가져올 표' }).click();
    await page.getByRole('option', { name: '회원' }).click();
    await expect(dialog.getByText('새 행 1')).toBeVisible();
    await expect(dialog.getByText('코드 겹침 2')).toBeVisible();
    await expect(dialog.getByText('잘못된 행 1')).toBeVisible();
    await expect(dialog.getByRole('combobox', { name: '2행 처리' })).toHaveText(
      '건너뛰기',
    );
    await dialog.getByRole('combobox', { name: '1행 처리' }).click();
    await page.getByRole('option', { name: '덮어쓰기' }).click();
    await dialog.getByRole('button', { name: '가져오기' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('gridcell', { name: /행 정책명$/ })).toHaveText(
      ['덮어쓴 가입', '탈퇴', '휴면'],
    );
  });

  test('정책 코드 칸이 든 범위는 `셀 병합`이 꺼져 있다', async ({ page }) => {
    await page.getByRole('gridcell', { name: '1행 정책 코드' }).click();
    await page.keyboard.press('Escape');
    await page
      .getByRole('gridcell', { name: '2행 정책명' })
      .click({ modifiers: ['Shift'] });
    const actions = page.getByRole('toolbar', { name: '선택 동작' });
    await expect(
      actions.getByRole('button', { name: '셀 병합' }),
    ).toBeDisabled();
  });
});
