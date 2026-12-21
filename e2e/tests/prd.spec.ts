import { expect, test } from '@/support/fixtures.ts';
import {
  addRequirement,
  linkPanel,
  openPlanning,
  PlanningKind,
  sectionBody,
} from '@/support/planning.ts';

const SECTIONS = [
  '1. 개요',
  '2. 문제 정의',
  '3. 목표',
  '4. 대상 사용자',
  '5. 범위',
  '6. 기능 요구사항',
  '7. 비기능 요구사항',
  '8. 사용자 흐름',
  '9. 우선순위 정의',
  '10. 성공 지표 (KPI)',
  '11. 리스크 및 대응',
  '12. 출시 계획',
  '13. 용어 정의',
  '14. 첨부',
];

test.describe('AC-PE-03 PRD 편집 (PRD-1 ~ PRD-12)', () => {
  test.beforeEach(async ({ page, project }) => {
    await openPlanning(page, project, PlanningKind.Prd);
  });

  test('문서 정보 표 · 목차 · 14개 절이 있고, 목차를 누르면 그 절로 간다', async ({
    page,
  }) => {
    await expect(page.getByRole('table', { name: '문서 정보' })).toBeVisible();
    const toc = page.getByRole('navigation', { name: '목차' });
    await expect(toc.getByRole('button')).toHaveText(SECTIONS);
    for (const title of SECTIONS) {
      await expect(page.getByRole('region', { name: title })).toBeAttached();
    }
    await toc.getByRole('button', { name: '14. 첨부' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: '14. 첨부' }),
    ).toBeInViewport();
  });

  test('Markdown 단축(#, -, 1., >, ```, ---) 뒤 공백이 바로 서식으로 바뀐다', async ({
    page,
  }) => {
    const body = sectionBody(page, '1. 개요');
    await body.click();
    const { keyboard } = page;
    await keyboard.type('## 소제목');
    await keyboard.press('Enter');
    await keyboard.type('- 글머리');
    await keyboard.press('Enter');
    await keyboard.press('Enter');
    await keyboard.type('1. 번호');
    await keyboard.press('Enter');
    await keyboard.press('Enter');
    await keyboard.type('> 인용');
    await keyboard.press('Enter');
    await keyboard.press('Enter');
    await keyboard.type('---');
    await keyboard.type(' ');
    await keyboard.type('```');
    await keyboard.type(' ');
    await keyboard.type('const a = 1;');

    await expect(body.getByRole('heading', { name: '소제목' })).toBeVisible();
    await expect(body.locator('ul > li')).toHaveText('글머리');
    await expect(body.locator('ol > li')).toHaveText('번호');
    await expect(body.locator('blockquote')).toHaveText('인용');
    await expect(body.locator('hr')).toHaveCount(1);
    await expect(body.locator('pre')).toHaveText('const a = 1;');
  });

  test('`/` 블록 메뉴: 이어서 치면 걸러지고, 없으면 안내, Enter로 넣고 Esc로 닫는다', async ({
    page,
  }) => {
    const body = sectionBody(page, '2. 문제 정의');
    await body.click();
    await page.keyboard.type('/');
    const menu = page.getByRole('listbox', { name: '블록 메뉴' });
    await expect(menu.getByRole('option')).toHaveCount(16);
    await page.keyboard.type('제목');
    await expect(menu.getByRole('option')).toHaveText([
      '제목 1',
      '제목 2',
      '제목 3',
      '제목 4',
    ]);
    await page.keyboard.type('없음');
    await expect(menu).toContainText('일치하는 블록이 없습니다');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();

    await page.keyboard.press('Enter');
    await page.keyboard.type('/표');
    await page.keyboard.press('Enter');
    const table = body.getByRole('table');
    await expect(table.getByRole('row')).toHaveCount(3);
    await expect(table.getByRole('columnheader')).toHaveCount(2);
    await page.keyboard.type('머리 칸');
    await expect(table.getByRole('columnheader').first()).toHaveText('머리 칸');
  });

  test('요구사항을 더하면 FR 번호가 이어지고 그 행이 골라지며 연결 패널이 열린다', async ({
    page,
  }) => {
    await addRequirement(page, '회원 가입');
    const panel = linkPanel(page);
    await expect(panel).toContainText('FR-01 · 회원 가입');
    await addRequirement(page, '공고 지원');
    await expect(panel).toContainText('FR-02 · 공고 지원');

    const table = page.getByRole('table', { name: '기능 요구사항' });
    await expect(table.getByRole('row')).toHaveCount(3);
    await expect(table.getByRole('cell', { name: /^FR-01/ })).toBeVisible();
    await expect(
      table.getByRole('cell', { name: /^FR-02/ }).getByRole('button', {
        name: '연결',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    await panel.getByRole('button', { name: '패널 닫기' }).click();
    await expect(panel).toBeHidden();
  });
});
