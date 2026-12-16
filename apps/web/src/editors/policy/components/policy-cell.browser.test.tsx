import {
  addPolicyRow,
  addPolicyTable,
  movePolicyRow,
  DocShare,
  ensureSchemaVersion,
  type PolicyTableView,
  selectPolicyTable,
} from '@polaris/doc-model';
import { PrdNodeType } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { CELL_MENU_ITEMS } from '@/editors/policy/lib/cell-block-setup';
import { renderCollabPolicy } from '@/editors/policy/testing/collab-policy-page';
import { UNDO_KEYS } from '@/shared/testing/keys';

const N = PrdNodeType.enum;
const VIEWPORT = { width: 1280, height: 900 };
const CELL = '1행 정책명';
const SECOND_ROW_CELL = '2행 정책명';
const LAST_ITEM = '인라인 코드';
/** 표에서 먼 캔버스 빈 자리 */
const BLANK_SPOT = { x: 1100, y: 700 };

/** 표 하나 + 행 둘(실행 취소 대상이 아니게 origin 없이) */
function seedTable(doc: Y.Doc): string {
  ensureSchemaVersion(doc);
  const { tableId } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 0, y: 0 },
  });
  addPolicyRow(doc, tableId);
  return tableId;
}

/** 실제 문서 화면처럼 협업 provider · awareness를 붙여 표 하나를 띄운다 */
async function renderTable() {
  const { screen, doc, seeded } = await renderCollabPolicy(seedTable);
  await expect
    .element(screen.getByRole('gridcell', { name: CELL }))
    .toBeVisible();
  return { screen, doc, tableId: seeded };
}

function tableOf(doc: Y.Doc, id: string): PolicyTableView {
  const table = selectPolicyTable(doc, id);
  if (!table) {
    throw new Error('표가 없다');
  }
  return table;
}

/** 첫 행 정책명 셀의 블록 종류 */
function nameBlockTypes(doc: Y.Doc, tableId: string): string[] {
  const table = tableOf(doc, tableId);
  const name = table.columns[1]!;
  return (table.rows[0]!.blocks[name.id] ?? []).map((node) => node.type);
}

async function openCell() {
  const { screen, doc, tableId } = await renderTable();
  await screen.getByRole('gridcell', { name: CELL }).click();
  const editor = screen.getByRole('textbox', { name: CELL });
  await expect.element(editor).toHaveFocus();
  return { screen, editor, doc, tableId };
}

describe('정책 셀 블록 편집(POL-21)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('셀을 누르면 편집기가 열린 채 남고, 친 글자가 셀에 들어간다', async () => {
    const { screen, editor, doc, tableId } = await openCell();
    await userEvent.keyboard('가입 조건');
    await expect.element(editor).toHaveFocus();
    await expect
      .element(screen.getByRole('textbox', { name: CELL }))
      .toHaveTextContent('가입 조건');
    const name = tableOf(doc, tableId).columns[1]!;
    await vi.waitFor(() =>
      expect(tableOf(doc, tableId).rows[0]!.cells[name.id]).toBe('가입 조건'),
    );
  });

  it('팀원이 위에 행을 넣어도 입력 중인 셀의 커서 · `/` 메뉴가 남는다(리뷰 #3)', async () => {
    const { screen, editor, doc, tableId } = await openCell();
    await userEvent.keyboard('/');
    const menu = screen.getByRole('listbox', { name: '블록 메뉴' });
    await expect.element(menu).toBeVisible();
    const view = editor.element();

    doc.transact(() => {
      const above = addPolicyRow(doc, tableId)!;
      movePolicyRow(doc, above, 0);
    });

    const moved = screen.getByRole('textbox', { name: SECOND_ROW_CELL });
    await expect.element(moved).toHaveFocus();
    expect(moved.element()).toBe(view);
    await expect.element(menu).toBeVisible();
    await userEvent.keyboard('제목');
    await expect.element(moved).toHaveTextContent('/제목');
    await expect.element(menu).toBeVisible();
  });

  it('캔버스 빈 곳을 누르면 편집이 끝나고 셀 선택이 풀린다', async () => {
    const { screen, editor } = await openCell();
    await screen
      .getByRole('application')
      .click({ position: BLANK_SPOT, force: true });
    await expect.element(editor).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('gridcell', { name: CELL }))
      .toHaveAttribute('aria-selected', 'false');
  });

  it('`/` 메뉴에 이미지 · 표가 없고, 방향키로 마지막 항목까지 내려가면 보인다', async () => {
    const { screen } = await openCell();
    await userEvent.keyboard('/');
    const menu = screen.getByRole('listbox', { name: '블록 메뉴' });
    await expect.element(menu).toBeVisible();
    expect(
      menu
        .getByRole('option')
        .elements()
        .map((option) => option.textContent),
    ).toEqual(CELL_MENU_ITEMS.map((item) => item.label));
    await expect
      .element(menu.getByRole('option', { name: '이미지' }))
      .not.toBeInTheDocument();
    await expect
      .element(menu.getByRole('option', { name: '표', exact: true }))
      .not.toBeInTheDocument();

    await userEvent.keyboard('{ArrowDown}'.repeat(CELL_MENU_ITEMS.length - 1));
    const last = menu.getByRole('option', { name: LAST_ITEM });
    await expect.element(last).toHaveAttribute('aria-selected', 'true');
    await expect
      .poll(() => {
        const list = menu.element().getBoundingClientRect();
        const item = last.element().getBoundingClientRect();
        return item.top >= list.top && item.bottom <= list.bottom;
      })
      .toBe(true);

    await userEvent.keyboard('{Escape}');
    await expect.element(menu).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('textbox', { name: CELL }))
      .toBeInTheDocument();
  });

  it('`/제목 2`를 고르면 그 블록이 제목이 되고 아래 빈 줄이 생기며, 빈 제목 맨 앞 Backspace로 텍스트로 돌아간다', async () => {
    const { doc, tableId } = await openCell();
    await userEvent.keyboard('/제목 2{Enter}');
    await expect
      .poll(() => nameBlockTypes(doc, tableId))
      .toEqual([N.heading, N.paragraph]);
    const name = tableOf(doc, tableId).columns[1]!;
    expect(tableOf(doc, tableId).rows[0]!.blocks[name.id]![0]).toMatchObject({
      attrs: { level: 2 },
    });

    await userEvent.keyboard('{Backspace}');
    await expect
      .poll(() => nameBlockTypes(doc, tableId))
      .toEqual([N.paragraph, N.paragraph]);
  });

  it('Enter는 새 블록, Esc로 편집을 끝내면 블록 모양 그대로 보인다. 블록 손잡이는 없다', async () => {
    const { screen, editor, doc, tableId } = await openCell();
    await userEvent.keyboard('가입 조건{Enter}만 14세 이상');
    await expect
      .poll(() => nameBlockTypes(doc, tableId))
      .toEqual([N.paragraph, N.paragraph]);
    await userEvent.hover(editor.getByText('가입 조건'));
    await expect
      .element(screen.getByRole('button', { name: '블록 손잡이' }))
      .not.toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await expect.element(editor).not.toBeInTheDocument();
    const name = tableOf(doc, tableId).columns[1]!;
    expect(tableOf(doc, tableId).rows[0]!.cells[name.id]).toBe(
      '가입 조건\n만 14세 이상',
    );
    const cell = screen.getByRole('gridcell', { name: CELL });
    expect(
      [...cell.element().querySelectorAll('p')].map((p) => p.textContent),
    ).toEqual(['가입 조건', '만 14세 이상']);
  });

  it('⌘Z(Ctrl+Z)로 셀 입력을 되돌린다', async () => {
    const { editor, doc, tableId } = await openCell();
    await userEvent.keyboard('가입 조건');
    await userEvent.keyboard('{Escape}');
    await expect.element(editor).not.toBeInTheDocument();
    const name = tableOf(doc, tableId).columns[1]!;
    expect(tableOf(doc, tableId).rows[0]!.cells[name.id]).toBe('가입 조건');

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(tableOf(doc, tableId).rows[0]!.cells[name.id]).toBeUndefined(),
    );
  });

  it('예전 형식 셀(글자 + format:h1)이 그대로 보이고, 편집한 뒤에도 글이 남는다', async () => {
    const { screen, doc, tableId } = await renderTable();
    const table = tableOf(doc, tableId);
    const name = table.columns[1]!;
    const row = doc
      .getMap<Y.Map<unknown>>(DocShare.Items)
      .get(table.rows[0]!.id)!;
    row.set(`cell:${name.id}`, '가입 조건');
    row.set(`format:${name.id}`, 'h1');
    const cell = screen.getByRole('gridcell', { name: CELL });
    await expect
      .element(cell.getByRole('heading', { level: 3 }))
      .toHaveTextContent('가입 조건');

    await cell.click();
    const editor = screen.getByRole('textbox', { name: CELL });
    await expect.element(editor).toHaveFocus();
    await expect
      .element(editor.getByRole('heading', { level: 3 }))
      .toHaveTextContent('가입 조건');
    await userEvent.keyboard('{End} 만 14세');
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() =>
      expect(tableOf(doc, tableId).rows[0]!.cells[name.id]).toBe(
        '가입 조건 만 14세',
      ),
    );
    expect(nameBlockTypes(doc, tableId)).toEqual([N.heading]);
    expect(row.has(`format:${name.id}`)).toBe(false);
  });
});
