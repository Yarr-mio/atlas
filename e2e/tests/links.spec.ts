import { AFTER_SAVE } from '@/support/after-save.ts';
import { addFrame } from '@/support/canvas.ts';
import { expect, test } from '@/support/fixtures.ts';
import {
  addLink,
  addPolicyTable,
  addRequirement,
  linkPanel,
  MOD,
  openPlanning,
  PlanningKind,
  typePolicyCell,
} from '@/support/planning.ts';
import type { Page } from '@playwright/test';
import type { TestProject } from '@/support/project.ts';

const ROW_PANEL = '관련 요구사항 · 정책';
const POLICY_1 = 'POL-01 · 비밀번호 규칙';
const POLICY_2 = 'POL-02 · 탈퇴 규칙';

/** 정책 정의표에 표 하나 + 정책 두 행(POL-01 · POL-02) */
async function seedPolicies(page: Page, project: TestProject): Promise<void> {
  await openPlanning(page, project, PlanningKind.Policy);
  await addPolicyTable(page, '회원');
  await typePolicyCell(page, '1행 정책 코드', 'POL-01');
  await typePolicyCell(page, '1행 정책명', '비밀번호 규칙');
  await page.getByRole('button', { name: '정책 행 추가' }).click();
  await typePolicyCell(page, '2행 정책 코드', 'POL-02');
  await typePolicyCell(page, '2행 정책명', '탈퇴 규칙');
}

/** PRD에 요구사항 하나를 더하고 정책을 잇는다. 연결 패널이 열린 채 남는다 */
async function linkRequirement(
  page: Page,
  project: TestProject,
  policies: readonly RegExp[],
): Promise<void> {
  await openPlanning(page, project, PlanningKind.Prd);
  await addRequirement(page, '회원 가입');
  for (const policy of policies) {
    await addLink(linkPanel(page), 'POL', policy);
  }
}

/**
 * 정책 n행에 들어온 FR 연결이 보일 때까지 기다린다. 들어온 연결은 PRD가 저장된 뒤의 서버 투영본이라,
 * 연결 직후(저장 전)에는 삭제 확인이 연결을 세지 못한다
 */
async function waitIncomingLink(page: Page, row: number): Promise<void> {
  await page.getByRole('button', { name: `${row}행 연결 편집` }).click();
  const panel = linkPanel(page, ROW_PANEL);
  await expect(panel.getByRole('link', { name: /^FR-01/ })).toBeVisible(
    AFTER_SAVE,
  );
  await panel.getByRole('button', { name: '패널 닫기' }).click();
}

/** 행 머리 오른쪽 위 빈자리(px). 왼쪽 위는 옮기기 손잡이, 아래는 `연결 편집` 단추라 피한다 */
const ROW_HEADER_INSET = 4;

/** 정책 정의표에서 n행을 골라 `선택 행 삭제` */
async function deletePolicyRow(page: Page, row: number): Promise<void> {
  const header = page.getByRole('rowheader', { name: `${row}행`, exact: true });
  const box = await header.boundingBox();
  expect(box).not.toBeNull();
  await header.click({
    position: { x: box!.width - ROW_HEADER_INSET, y: ROW_HEADER_INSET },
  });
  await expect(header).toHaveAttribute('aria-selected', 'true');
  await page
    .getByRole('toolbar', { name: '선택 동작' })
    .getByRole('button', { name: '선택 행 삭제' })
    .click();
}

test.describe('문서 간 연결 (TR · POL-13)', () => {
  test('AC-PE-09 FR에서 정책 · 화면을 찾아 잇고, 양쪽에서 원본으로 간다', async ({
    canvas,
    project,
  }) => {
    const { page } = canvas;
    await addFrame(canvas);
    const [frame] = await canvas.layerNames();
    await seedPolicies(page, project);
    await openPlanning(page, project, PlanningKind.Prd);
    await addRequirement(page, '회원 가입');
    const panel = linkPanel(page);
    await addLink(panel, 'POL-01', /비밀번호 규칙/);
    await addLink(panel, frame!, new RegExp(frame!));
    const linked = panel.getByRole('list', { name: '연결된 항목 목록' });
    await expect(linked.getByRole('link')).toHaveText([POLICY_1, frame!]);

    await linked.getByRole('link', { name: POLICY_1 }).click();
    await expect(page).toHaveURL(/planning\/policy/);
    await expect(
      page.getByRole('rowheader', { name: '1행', exact: true }),
    ).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: '1행 연결 편집' }).click();
    const rowPanel = linkPanel(page, ROW_PANEL);
    await rowPanel.getByRole('link', { name: 'FR-01 · 회원 가입' }).click();

    await expect(page).toHaveURL(/planning\/prd/);
    await expect(linkPanel(page)).toContainText('FR-01 · 회원 가입');
    await linkPanel(page).getByRole('link', { name: frame! }).click();
    await expect(page).toHaveURL(/planning\/screens/);
    await expect(canvas.selectedRows()).toHaveAttribute('aria-label', frame!);
  });

  test('AC-PE-05 · POL-13 연결 없는 행은 바로 지워지고, FR에 연결된 행은 "연결 1개가 끊깁니다" 확인 뒤 지워진다', async ({
    page,
    project,
  }) => {
    await seedPolicies(page, project);
    await linkRequirement(page, project, [/비밀번호 규칙/]);

    await openPlanning(page, project, PlanningKind.Policy);
    await waitIncomingLink(page, 1);
    await deletePolicyRow(page, 2);
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(
      page.getByRole('rowheader', { name: '2행', exact: true }),
    ).toHaveCount(0);

    await deletePolicyRow(page, 1);
    const dialog = page.getByRole('dialog', { name: '정책 행 삭제' });
    await expect(dialog).toContainText('연결 1개가 끊깁니다');
    await dialog.getByRole('button', { name: '삭제' }).click();
    await expect(page.getByRole('rowheader', { name: /행$/ })).toHaveCount(0);

    await openPlanning(page, project, PlanningKind.Prd);
    await page.getByRole('button', { name: '연결', exact: true }).click();
    await expect(linkPanel(page)).toContainText('삭제된 항목', AFTER_SAVE);
  });

  test('AC-PE-10 지운 정책은 "삭제된 항목"과 마지막 이름 · 코드로 보이고, ⌘Z로 행과 연결이 돌아오며 다른 연결은 그대로다', async ({
    page,
    project,
  }) => {
    await seedPolicies(page, project);
    await linkRequirement(page, project, [/비밀번호 규칙/, /탈퇴 규칙/]);
    const prd = await page.context().newPage();
    await openPlanning(prd, project, PlanningKind.Prd);
    await prd.getByRole('button', { name: '연결', exact: true }).click();
    const linked = linkPanel(prd).getByRole('list', {
      name: '연결된 항목 목록',
    });

    await openPlanning(page, project, PlanningKind.Policy);
    await waitIncomingLink(page, 1);
    await deletePolicyRow(page, 1);
    await page
      .getByRole('dialog', { name: '정책 행 삭제' })
      .getByRole('button', { name: '삭제' })
      .click();
    const deleted = linked
      .getByRole('listitem')
      .filter({ hasText: '삭제된 항목' });
    await expect(deleted).toContainText(POLICY_1, AFTER_SAVE);
    await expect(linked.getByRole('link', { name: POLICY_2 })).toBeVisible();

    await page.getByRole('application').click({ position: { x: 600, y: 500 } });
    await page.keyboard.press(`${MOD}+Z`);
    await expect(page.getByRole('gridcell', { name: /정책 코드$/ })).toHaveText(
      ['POL-01', 'POL-02'],
    );
    await expect(deleted).toHaveCount(0, AFTER_SAVE);
    await expect(linked.getByRole('link')).toHaveText([POLICY_1, POLICY_2]);
  });

  test('AC-PE-11 FR 이름을 바꿔도 연결이 남고, FR을 지우고 같은 코드로 새로 만들면 옛 연결이 붙지 않는다', async ({
    page,
    project,
  }) => {
    await seedPolicies(page, project);
    await linkRequirement(page, project, [/비밀번호 규칙/]);
    await page.getByRole('textbox', { name: '1행 기능' }).fill('회원 등록');

    const policy = await page.context().newPage();
    await openPlanning(policy, project, PlanningKind.Policy);
    await policy.getByRole('button', { name: '1행 연결 편집' }).click();
    await expect(
      linkPanel(policy, ROW_PANEL).getByRole('link', {
        name: 'FR-01 · 회원 등록',
      }),
    ).toBeVisible(AFTER_SAVE);

    await page.getByRole('button', { name: '1행 삭제' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '삭제' })
      .click();
    await expect(
      page.getByRole('table', { name: '기능 요구사항' }),
    ).toBeHidden();
    await addRequirement(page, '회원 가입');
    const panel = linkPanel(page);
    await expect(panel).toContainText('FR-01 · 회원 가입');
    await expect(panel).toContainText('연결된 항목이 없습니다');
  });
});
