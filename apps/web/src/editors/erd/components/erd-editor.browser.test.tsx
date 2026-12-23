import {
  selectCanvasNodes,
  selectErd,
  updateErdColumn,
} from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  DRAG_STEPS,
  renderErd,
} from '@/editors/erd/testing/erd-editor-fixture';
import { newErdDoc, seedErd } from '@/editors/erd/testing/erd-seed';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 800 };
const EMPTY_SPOT = { x: 120, y: 560 };

const tablesOf = (doc: Y.Doc) =>
  selectErd(doc).tables.map(({ name, columns }) => [
    name,
    ...columns.map((column) => column.name),
  ]);

function seeded() {
  const doc = newErdDoc();
  return { doc, ...seedErd(doc) };
}

describe('ERD 캔버스', () => {
  useViewport(VIEWPORT);

  it('`테이블 추가`로 만들면 이름을 바로 고치고, 이어서 컬럼을 더한다', async () => {
    const doc = newErdDoc();
    const screen = await renderErd(doc);
    await screen.getByRole('button', { name: '테이블 추가' }).click();
    const name = screen.getByRole('textbox', { name: '테이블 이름' }).first();
    await expect.element(name).toHaveFocus();
    await userEvent.keyboard('user{Enter}');
    expect(tablesOf(doc)).toEqual([['user']]);

    await screen
      .getByTestId('erd-table')
      .getByRole('button', { name: '컬럼 추가' })
      .click();
    await expect
      .element(screen.getByTestId('erd-table').getByRole('textbox'))
      .toHaveFocus();
    await userEvent.keyboard('email{Enter}');
    expect(tablesOf(doc)).toEqual([['user', 'email']]);
    await expect.element(screen.getByText('테이블 1 · 관계 0')).toBeVisible();
  });

  it('빈 곳을 더블클릭하면 그 자리에 테이블이 생기고 화면은 확대되지 않는다', async () => {
    const { doc } = seeded();
    const screen = await renderErd(doc);
    await expect.element(screen.getByText('saved_posting')).toBeVisible();
    const editor = screen.getByTestId('editor').element();
    const viewport = () =>
      editor.querySelector<HTMLElement>('.react-flow__viewport')!.style
        .transform;
    const before = viewport();
    const pane = page.elementLocator(
      editor.querySelector('.react-flow__pane')!,
    );
    await pane.dblClick({ position: EMPTY_SPOT });
    await vi.waitFor(() => expect(selectErd(doc).tables).toHaveLength(4));
    expect(viewport()).toBe(before);
    const added = selectErd(doc).tables.at(-1)!;
    expect(added.name).toBe('new_table');
    const card = screen
      .getByRole('table', { name: 'new_table 테이블' })
      .element()
      .closest('.react-flow__node')!
      .getBoundingClientRect();
    const canvas = pane.element().getBoundingClientRect();
    expect(card.left - canvas.left).toBeCloseTo(EMPTY_SPOT.x, 0);
    expect(card.top - canvas.top).toBeCloseTo(EMPTY_SPOT.y, 0);
  });

  it('이름을 더블클릭해 고친다. 규칙에 어긋나거나 겹치면 까닭을 보이고, Esc로 되돌린다', async () => {
    const { doc } = seeded();
    const screen = await renderErd(doc);
    await screen.getByText('posting', { exact: true }).dblClick();
    const input = screen
      .getByTestId('erd-table')
      .getByRole('textbox', { name: '테이블 이름' });
    await input.fill('Job Posting');
    await userEvent.keyboard('{Enter}');
    await expect.element(input).toHaveAttribute('aria-invalid', 'true');
    await input.fill('user');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByText('같은 이름의 테이블이 있습니다'))
      .toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(input).not.toBeInTheDocument();
    expect(selectErd(doc).tables[1]?.name).toBe('posting');

    await screen.getByText('email').dblClick();
    await userEvent.keyboard('mail{Enter}');
    expect(tablesOf(doc)[0]).toEqual(['user', 'id', 'mail', 'name']);
  });

  it('머리를 끌어 옮긴다', async () => {
    const { doc, tables } = seeded();
    const screen = await renderErd(doc);
    const before = selectCanvasNodes(doc).find(({ id }) => id === tables.user)!;
    await userEvent.dragAndDrop(
      screen.getByText('user', { exact: true }),
      page.elementLocator(
        screen
          .getByTestId('editor')
          .element()
          .querySelector('.react-flow__pane')!,
      ),
      { targetPosition: EMPTY_SPOT, steps: DRAG_STEPS },
    );
    await vi.waitFor(() =>
      expect(
        selectCanvasNodes(doc).find(({ id }) => id === tables.user)!.y,
      ).toBeGreaterThan(before.y),
    );
  });

  it('키 칸을 끌어 컬럼 순서를 바꾼다', async () => {
    const { doc } = seeded();
    const screen = await renderErd(doc);
    const row = (name: string) =>
      screen.getByRole('row', { name, exact: true });
    await userEvent.dragAndDrop(
      row('user.name').getByRole('cell').first(),
      row('user.id'),
      { steps: DRAG_STEPS },
    );
    await vi.waitFor(() =>
      expect(tablesOf(doc)[0]).toEqual(['user', 'name', 'id', 'email']),
    );
    await screen.getByText('테이블 3 · 관계 2').click();
    await userEvent.keyboard(UNDO_KEYS);
  });

  it('PK · FK · nullable을 보이고 팀원이 고치면 바로 바뀐다', async () => {
    const { doc, columns } = seeded();
    const screen = await renderErd(doc);
    const row = (name: string) =>
      screen.getByRole('row', { name, exact: true });
    await expect.element(row('user.id')).toHaveTextContent('PKiduuid');
    await expect
      .element(row('saved_posting.user_id'))
      .toHaveTextContent('FKuser_iduuid');
    await expect
      .element(row('saved_posting.memo'))
      .toHaveTextContent('memotext?');
    updateErdColumn(doc, columns.email, { nullable: true });
    await expect.element(row('user.email')).toHaveTextContent('emailtext?');
  });

  it('테이블을 지우면 관계선도 함께 사라지고 ⌘Z 한 번에 함께 돌아온다', async () => {
    const { doc } = seeded();
    const before = selectErd(doc);
    const screen = await renderErd(doc);
    await screen
      .getByRole('button', { name: 'saved_posting 테이블 메뉴' })
      .click();
    await screen.getByRole('menuitem', { name: '테이블 삭제' }).click();
    await expect.element(screen.getByText('테이블 2 · 관계 0')).toBeVisible();
    await userEvent.keyboard(UNDO_KEYS);
    await expect.element(screen.getByText('테이블 3 · 관계 2')).toBeVisible();
    expect(selectErd(doc)).toEqual(before);
  });

  it('`[[ERD#테이블.컬럼]]`으로 열면 그 테이블을 골라 속성을 보인다', async () => {
    const { doc, columns } = seeded();
    const screen = await renderErd(doc, columns.savedUser);
    await expect
      .element(screen.getByRole('textbox', { name: '테이블 이름' }))
      .toHaveValue('saved_posting');
    await expect
      .element(screen.getByRole('row', { name: 'saved_posting.user_id' }))
      .toHaveClass('bg-surface-selected');
  });

  it('카드에서 이름을 쓰는 동안 ⌘Z는 문서를 되돌리지 않고, 조합을 끝내는 Enter로 저장하지 않는다', async () => {
    const { doc } = seeded();
    const screen = await renderErd(doc);
    await screen.getByText('email').dblClick();
    await userEvent.keyboard('mail{Enter}');
    await screen.getByText('company').dblClick();
    await userEvent.keyboard('brand');
    await userEvent.keyboard(UNDO_KEYS);
    expect(tablesOf(doc)[0]).toEqual(['user', 'id', 'mail', 'name']);

    const input = screen
      .getByTestId('erd-table')
      .getByRole('textbox', { name: '컬럼 이름' });
    await input.fill('brand');
    // Safari는 조합을 끝내는 Enter를 keyCode 229로만 알린다
    input.element().dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        keyCode: 229,
        bubbles: true,
      }),
    );
    await expect.element(input).toBeVisible();
    expect(tablesOf(doc)[1]).toContain('company');
  });
});
