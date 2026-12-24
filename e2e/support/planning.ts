import { expect, type Locator, type Page } from '@playwright/test';
import type { TestProject } from '@/support/project.ts';

/** 기획 문서 종류(주소의 :kind) */
export const PlanningKind = {
  Prd: 'prd',
  Ia: 'ia',
  Policy: 'policy',
  Flow: 'flow',
  Screens: 'screens',
} as const;
export type PlanningKind = (typeof PlanningKind)[keyof typeof PlanningKind];

/** 사이드바 기획 목록 순서(C-2)와 종류 이름 */
export const PLANNING_DOCS: readonly {
  readonly kind: PlanningKind;
  readonly label: string;
}[] = [
  { kind: PlanningKind.Prd, label: 'PRD' },
  { kind: PlanningKind.Ia, label: 'IA' },
  { kind: PlanningKind.Policy, label: '정책 정의표' },
  { kind: PlanningKind.Flow, label: '사용자 흐름' },
  { kind: PlanningKind.Screens, label: '화면 설계' },
];

export const MOD = 'ControlOrMeta';
const MORE = '문서 더보기';

export const planningPath = ({ ws, key }: TestProject, kind: PlanningKind) =>
  `/w/${ws}/p/${key}/planning/${kind}`;

/** 기획 문서를 열고 문서 머리가 보일 때까지 기다린다 */
export async function openPlanning(
  page: Page,
  project: TestProject,
  kind: PlanningKind,
): Promise<void> {
  await page.goto(planningPath(project, kind));
  await expect(page.getByRole('button', { name: MORE })).toBeVisible();
}

/** 문서 머리 `⋯` 메뉴 항목 */
export async function moreMenuItem(page: Page, name: string): Promise<Locator> {
  await page.getByRole('button', { name: MORE }).click();
  return page.getByRole('menu', { name: MORE }).getByRole('menuitem', { name });
}

/** PRD 절 본문 편집기(1~14절) */
export const sectionBody = (page: Page, title: string) =>
  page.getByRole('textbox', { name: `${title} 본문` });

/** 요구사항 행을 더하고 기능 이름을 쓴다. 더한 행의 번호(1부터)를 돌려준다 */
export async function addRequirement(
  page: Page,
  title: string,
): Promise<number> {
  const rows = page
    .getByRole('table', { name: '기능 요구사항' })
    .getByRole('textbox', { name: /^\d+행 기능$/ });
  const before = await rows.count();
  await page.getByRole('button', { name: '요구사항 추가' }).click();
  const row = before + 1;
  const name = page.getByRole('textbox', { name: `${row}행 기능` });
  await name.fill(title);
  return row;
}

/** 연결 패널(PRD 요구사항 · IA 항목 · 정책 행이 같은 모양) */
export const linkPanel = (page: Page, name = '연결된 항목') =>
  page.getByRole('complementary', { name });

/** 열린 연결 패널에서 `연결 추가` → 검색 → 후보를 눌러 잇는다 */
export async function addLink(
  panel: Locator,
  search: string,
  candidate: RegExp,
): Promise<void> {
  await panel.getByRole('button', { name: '연결 추가' }).click();
  await panel.getByRole('textbox', { name: '이름이나 코드 검색' }).fill(search);
  await panel
    .getByRole('list', { name: '연결 후보' })
    .getByRole('button', { name: candidate })
    .click();
}

/** 연결 패널에 열린 요구사항의 개발 담당을 정한다 */
export async function assignDev(page: Page, name: string): Promise<void> {
  const owner = linkPanel(page).getByRole('group', { name: '개발 담당' });
  await owner.getByRole('button', { name: '개발 담당 변경' }).click();
  await page.getByRole('option', { name: new RegExp(name) }).click();
  await expect(owner).toContainText(name);
}

/** 빈 정책 정의표에 표를 하나 더한다 */
export async function addPolicyTable(page: Page, title: string): Promise<void> {
  await page.getByRole('button', { name: '표 추가' }).first().click();
  const dialog = page.getByRole('dialog', { name: '표 추가' });
  await dialog.getByRole('textbox', { name: '표 이름' }).fill(title);
  await dialog.getByRole('button', { name: '추가' }).click();
  await expect(page.getByRole('grid', { name: `${title} 표` })).toBeVisible();
}

/** 정책 셀(예: `1행 정책 코드`)을 눌러 글을 친 뒤 편집을 끝낸다 */
export async function typePolicyCell(
  page: Page,
  cell: string,
  text: string,
): Promise<void> {
  await page.getByRole('gridcell', { name: cell }).click();
  const editor = page.getByRole('textbox', { name: cell });
  await expect(editor).toBeFocused();
  await page.keyboard.type(text);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('gridcell', { name: cell })).toContainText(text);
}
