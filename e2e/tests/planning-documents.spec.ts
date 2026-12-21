import type { Locator } from '@playwright/test';
import { expect, test } from '@/support/fixtures.ts';
import {
  addLink,
  addPolicyTable,
  addRequirement,
  linkPanel,
  openPlanning,
  PLANNING_DOCS,
  PlanningKind,
  typePolicyCell,
} from '@/support/planning.ts';

/** 각 빈 문서가 보여 주는 것(C21 ~ C25 · C25-1) */
const EMPTY_MARK: Readonly<Record<PlanningKind, (main: Locator) => Locator>> = {
  prd: (main) => main.getByRole('textbox', { name: '1. 개요 본문' }),
  ia: (main) => main.getByRole('group', { name: 'E2E 프로젝트 항목' }),
  policy: (main) =>
    main.getByRole('heading', { name: '아직 정책 표가 없습니다' }),
  flow: (main) => main.getByRole('group', { name: '시작 단계' }),
  screens: (main) =>
    main.getByRole('heading', { name: '아직 화면이 없습니다' }),
};

test.describe('AC-PE-01 새 프로젝트의 기획 문서 (C-1 · C-2)', () => {
  test('다섯 문서가 순서대로 있고 더 만들거나 지우는 버튼이 없으며, 각 문서는 빈 상태다', async ({
    page,
    project,
  }) => {
    await openPlanning(page, project, PlanningKind.Prd);
    const list = page.getByRole('navigation', { name: '영역 목록' });
    await expect(list.getByRole('link')).toHaveText(
      PLANNING_DOCS.map(({ label }) => label),
    );
    await expect(list.getByRole('button')).toHaveCount(0);

    const main = page.getByRole('main');
    for (const { kind, label } of PLANNING_DOCS) {
      await list.getByRole('link', { name: label, exact: true }).click();
      await expect(
        main.getByRole('heading', { level: 1, name: label }),
      ).toBeVisible();
      await expect(EMPTY_MARK[kind](main)).toBeVisible();
    }
  });
});

test.describe('AC-PE-02 화면 설계 보기 · 항목 주소 (C-3 · C-6)', () => {
  test('화면 설계는 스토리보드가 먼저 열리고 탭으로 디자인 캔버스에 간다', async ({
    page,
    project,
  }) => {
    await openPlanning(page, project, PlanningKind.Screens);
    const tabs = page.getByRole('tablist', { name: '화면 설계 보기' });
    await expect(tabs.getByRole('tab', { name: '스토리보드' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await tabs.getByRole('tab', { name: '디자인 캔버스' }).click();
    await expect(page).toHaveURL(/view=canvas/);
    await expect(
      page.getByRole('toolbar', { name: '디자인 도구' }),
    ).toBeVisible();
  });

  test('FR 항목 주소를 새 탭에 붙여 열면 그 FR이 골라져 있다', async ({
    page,
    project,
  }) => {
    await openPlanning(page, project, PlanningKind.Policy);
    await addPolicyTable(page, '회원');
    await typePolicyCell(page, '1행 정책명', '비밀번호 규칙');
    await openPlanning(page, project, PlanningKind.Prd);
    await addRequirement(page, '회원 가입');
    await addRequirement(page, '공고 지원');
    await addLink(linkPanel(page), '비밀번호', /비밀번호 규칙/);

    await openPlanning(page, project, PlanningKind.Policy);
    await page.getByRole('button', { name: '1행 연결 편집' }).click();
    const href = await linkPanel(page, '관련 요구사항 · 정책')
      .getByRole('link', { name: /^FR-02/ })
      .getAttribute('href');
    expect(href).toMatch(/planning\/prd\?anchor=/);

    const fresh = await page.context().newPage();
    await fresh.goto(href!);
    await expect(linkPanel(fresh)).toContainText('FR-02 · 공고 지원');
    await expect(
      fresh
        .getByRole('table', { name: '기능 요구사항' })
        .getByRole('cell', { name: /^FR-02/ })
        .getByRole('button', { name: '연결' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });
});
