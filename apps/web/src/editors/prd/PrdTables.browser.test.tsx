import { addPrdRow, selectPrdTable, setPrdCell } from '@polaris/doc-model';
import { PRD_TABLE_COLUMNS } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { openPrd, seededDoc } from '@/editors/prd/testing/prd-page';

const PANEL = '연결된 항목';
const SHOWN = '1';
/** 행 삭제 버튼 크기(W4-D4) */
const DELETE_BUTTON_SIZE = 20;
const HIDDEN = '0';
/** ProseMirror처럼 Mac이면 ⌘, 아니면 Ctrl */
const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';

/** 토큰 클래스를 단 빈 요소의 계산된 값(테마 토큰과 같은 색인지 비교) */
function tokenValue(className: string, property: string): string {
  const probe = document.createElement('span');
  probe.className = className;
  document.body.append(probe);
  const value = getComputedStyle(probe).getPropertyValue(property);
  probe.remove();
  return value;
}

function styleOf(element: Element, property: string): string {
  return getComputedStyle(element).getPropertyValue(property);
}

async function openTables(doc = seededDoc()) {
  const opened = await openPrd(doc);
  const { screen } = opened;
  const table = (name: string) => screen.getByRole('table', { name });
  const panel = screen.getByRole('complementary', { name: PANEL });
  const linkButton = (row: number) =>
    table('기능 요구사항')
      .getByRole('row')
      .nth(row)
      .getByRole('button', { name: '연결' });
  return { ...opened, table, panel, linkButton };
}

describe('표 행 추가 · 칸 입력 (PRD-8 · 9)', () => {
  it('사용자 · 리스크 추가는 행을 더하고 첫 칸에 커서를 둔다', async () => {
    const { doc, screen, table } = await openTables();
    await screen.getByRole('button', { name: '사용자 추가' }).click();
    const userType = table('대상 사용자').getByRole('textbox', {
      name: '1행 사용자 유형',
    });
    await expect.element(userType).toHaveFocus();
    await userEvent.keyboard('회원');
    await expect
      .poll(() => selectPrdTable(doc, 'users')[0]?.cells.userType)
      .toBe('회원');

    await screen.getByRole('button', { name: '리스크 추가' }).click();
    await expect
      .element(
        table('리스크 및 대응').getByRole('textbox', { name: '1행 리스크' }),
      )
      .toHaveFocus();
    await expect
      .element(screen.getByRole('heading', { name: '체크리스트' }))
      .toBeVisible();
  });

  it('요구사항 추가는 FR 번호를 잇고, 그 행을 고르며 연결 패널을 연다 (AC-PE-03 · PRD+1)', async () => {
    const { doc, screen, table, panel, linkButton } = await openTables();
    const add = screen.getByRole('button', { name: '요구사항 추가' });
    await add.click();
    await userEvent.keyboard('공고 저장');
    await add.click();
    await expect
      .element(
        table('기능 요구사항').getByRole('textbox', { name: '2행 기능' }),
      )
      .toHaveFocus();
    expect(
      selectPrdTable(doc, 'functional').map((row) => row.cells.code),
    ).toEqual(['FR-01', 'FR-02']);
    await expect.element(panel).toBeVisible();
    await expect.element(panel.getByText('FR-02')).toBeVisible();
    await expect.element(linkButton(2)).toHaveAttribute('aria-pressed', 'true');
    await expect
      .element(linkButton(1))
      .toHaveAttribute('aria-pressed', 'false');
  });
});

describe('행 삭제 확인 (PRD-10)', () => {
  it('`×`를 누르면 확인을 묻고, 취소하면 남고 삭제하면 지운다. ⌘Z로 살아난다', async () => {
    const seeded = seededDoc();
    const row = addPrdRow(seeded, 'users');
    setPrdCell(seeded, { rowId: row, column: 'userType' }, '비회원');
    const { doc, screen, table } = await openTables(seeded);
    const remove = table('대상 사용자').getByRole('button', {
      name: '1행 삭제',
    });
    const dialog = screen.getByRole('dialog', { name: '행을 삭제할까요?' });

    await remove.click();
    await expect.element(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '취소' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(selectPrdTable(doc, 'users')).toHaveLength(1);

    await remove.click();
    await dialog.getByRole('button', { name: '삭제' }).click();
    await expect.poll(() => selectPrdTable(doc, 'users')).toHaveLength(0);
    await expect
      .element(screen.getByRole('table', { name: '대상 사용자' }))
      .not.toBeInTheDocument();

    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await expect
      .poll(() => selectPrdTable(doc, 'users')[0]?.cells.userType)
      .toBe('비회원');
  });

  it('고른 요구사항을 지우면 연결 패널도 닫힌다', async () => {
    const { screen, table, panel } = await openTables();
    await screen.getByRole('button', { name: '요구사항 추가' }).click();
    await expect.element(panel).toBeVisible();
    await table('기능 요구사항')
      .getByRole('button', { name: '1행 삭제' })
      .click();
    await screen.getByRole('button', { name: '삭제' }).click();
    await expect.element(panel).not.toBeInTheDocument();
  });
});

describe('행 삭제 `×` 마지막 칸 여백 (W4-D4)', () => {
  it('삭제용 열 · 빈 머리 칸이 없고, 행 hover · 포커스 때 `×`가 마지막 칸 여백에 떠서 내용을 가리지 않는다', async () => {
    const seeded = seededDoc();
    const first = addPrdRow(seeded, 'users');
    setPrdCell(seeded, { rowId: first, column: 'userType' }, '회원');
    addPrdRow(seeded, 'users');
    const { doc, screen, table } = await openTables(seeded);
    const users = table('대상 사용자');
    const columns = PRD_TABLE_COLUMNS.users.length;

    const heads = users.getByRole('columnheader').all();
    expect(heads).toHaveLength(columns);
    for (const head of heads) {
      expect(head.element().textContent?.trim()).not.toBe('');
    }
    const firstRow = users.getByRole('row').nth(1);
    expect(firstRow.getByRole('cell').all()).toHaveLength(columns);

    const remove = users.getByRole('button', { name: '1행 삭제' });
    const lastCell = firstRow
      .getByRole('cell')
      .nth(columns - 1)
      .element();
    const lastInput = users
      .getByRole('textbox', { name: '1행 주요 니즈' })
      .element();
    expect(lastCell.contains(remove.element())).toBe(true);
    const opacity = () => getComputedStyle(remove.element()).opacity;
    expect(opacity()).toBe(HIDDEN);

    await firstRow.hover();
    await expect.poll(opacity).toBe(SHOWN);
    const button = remove.element().getBoundingClientRect();
    const cell = lastCell.getBoundingClientRect();
    expect(button.left).toBeGreaterThanOrEqual(
      lastInput.getBoundingClientRect().right,
    );
    expect(button.right).toBeLessThanOrEqual(cell.right);
    expect(button.width).toBe(DELETE_BUTTON_SIZE);

    await users.getByRole('row').nth(2).hover();
    await expect.poll(opacity).toBe(HIDDEN);
    await users.getByRole('textbox', { name: '1행 주요 니즈' }).click();
    await userEvent.tab();
    await expect.element(remove).toHaveFocus();
    await expect.poll(opacity).toBe(SHOWN);

    await userEvent.keyboard('{Enter}');
    const dialog = screen.getByRole('dialog', { name: '행을 삭제할까요?' });
    await dialog.getByRole('button', { name: '삭제' }).click();
    await expect.poll(() => selectPrdTable(doc, 'users')).toHaveLength(1);
    expect(selectPrdTable(doc, 'users')[0]?.cells.userType).not.toBe('회원');
  });

  it('요구사항 표의 우선순위 머리는 한 줄이고, `×`는 우선순위 입력칸을 가리지 않는다', async () => {
    const seeded = seededDoc();
    const row = addPrdRow(seeded, 'functional');
    setPrdCell(seeded, { rowId: row, column: 'priority' }, 'P0');
    const { table } = await openTables(seeded);
    const requirements = table('기능 요구사항');
    const height = (name: string) =>
      requirements
        .getByRole('columnheader', { name })
        .element()
        .getBoundingClientRect().height;
    expect(height('우선순위')).toBe(height('ID'));

    await requirements.getByRole('row').nth(1).hover();
    const priority = requirements
      .getByRole('textbox', { name: '1행 우선순위' })
      .element()
      .getBoundingClientRect();
    const remove = requirements
      .getByRole('button', { name: '1행 삭제' })
      .element()
      .getBoundingClientRect();
    expect(remove.left).toBeGreaterThanOrEqual(priority.right);
  });
});

describe('FR `연결` 선택 · 패널 (PRD-11)', () => {
  it('다른 행의 `연결`이면 선택과 패널이 옮겨 가고, 패널 `×`로 닫으면 선택이 풀린다', async () => {
    const { screen, panel, linkButton } = await openTables();
    const add = screen.getByRole('button', { name: '요구사항 추가' });
    await add.click();
    await add.click();

    await linkButton(1).click();
    await expect.element(linkButton(1)).toHaveAttribute('aria-pressed', 'true');
    await expect
      .element(linkButton(2))
      .toHaveAttribute('aria-pressed', 'false');
    await expect.element(panel.getByText('FR-01')).toBeVisible();

    await linkButton(2).click();
    await expect.element(panel.getByText('FR-02')).toBeVisible();
    await expect
      .element(linkButton(1))
      .toHaveAttribute('aria-pressed', 'false');

    await panel.getByRole('button', { name: '패널 닫기' }).click();
    await expect.element(panel).not.toBeInTheDocument();
    await expect
      .element(linkButton(2))
      .toHaveAttribute('aria-pressed', 'false');
  });
});

describe('표 모양 (W4-D5 · D6 · D7)', () => {
  it('`＋ 추가` 글자는 accent, 우선순위 칸은 굵게 · 가운데, 고른 FR `연결`은 accent 테두리', async () => {
    const { screen, table, linkButton } = await openTables();
    const accent = tokenValue('text-text-accent', 'color');
    for (const name of ['사용자 추가', '요구사항 추가', '리스크 추가']) {
      const button = screen.getByRole('button', { name }).element();
      expect(styleOf(button, 'color')).toBe(accent);
    }

    await screen.getByRole('button', { name: '요구사항 추가' }).click();
    await screen.getByRole('button', { name: '요구사항 추가' }).click();
    const priority = table('기능 요구사항')
      .getByRole('textbox', { name: '1행 우선순위' })
      .element();
    expect(styleOf(priority, 'text-align')).toBe('center');
    expect(styleOf(priority, 'font-weight')).toBe(
      tokenValue('font-semibold', 'font-weight'),
    );

    const borderAccent = tokenValue(
      'border border-border-accent',
      'border-top-color',
    );
    await expect.element(linkButton(2)).toHaveAttribute('aria-pressed', 'true');
    expect(styleOf(linkButton(2).element(), 'border-top-color')).toBe(
      borderAccent,
    );
    expect(styleOf(linkButton(1).element(), 'border-top-color')).not.toBe(
      borderAccent,
    );
  });
});
