import { selectPrdInfo } from '@polaris/doc-model';
import { PRD_SECTION_KEYS, PrdNodeType, type PrdNode } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { bodyOf, openPrd, textOf } from '@/editors/prd/testing/prd-page';

const SECTION_COUNT = PRD_SECTION_KEYS.length;
const LAST_SECTION = `${SECTION_COUNT}. 첨부`;
const BLOCK_COUNT = 16;
const HEADING_COUNT = 4;
const TABLE_ROWS = 3;
const TABLE_COLUMNS = 2;
/** ProseMirror처럼 Mac이면 ⌘, 아니면 Ctrl */
const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';

describe('PRD 틀 (PRD-1 · 2 · 3 · 4 · C21)', () => {
  it('문서 정보 처음 값 · 목차 2열 · 14개 절과 회색 안내를 보이고, 목차를 누르면 그 절로 스크롤한다', async () => {
    const { doc, screen } = await openPrd();
    await expect
      .element(screen.getByRole('textbox', { name: '제품명' }))
      .toHaveValue('알림톡');
    await expect
      .element(screen.getByRole('textbox', { name: '작성자' }))
      .toHaveValue('민석');
    await expect
      .element(screen.getByRole('textbox', { name: '문서명' }))
      .toHaveValue('');

    const toc = screen.getByRole('navigation', { name: '목차' });
    expect(toc.getByRole('list').all()).toHaveLength(2);
    expect(toc.getByRole('button').all()).toHaveLength(SECTION_COUNT);
    expect(screen.getByRole('heading', { level: 2 }).all()).toHaveLength(
      SECTION_COUNT + 1,
    );
    const placeholder = document.querySelector('[data-placeholder]');
    expect(placeholder?.getAttribute('data-placeholder')).toBe(
      '개요를 입력하세요. /로 블록 넣기',
    );

    const last = screen.getByRole('heading', { name: LAST_SECTION });
    await toc.getByRole('button', { name: LAST_SECTION }).click();
    await expect.element(last).toBeInViewport();

    await screen.getByRole('textbox', { name: '문서명' }).fill('알림 PRD');
    expect(selectPrdInfo(doc).docName).toBe('알림 PRD');
  });
});

describe('본문 편집 (PRD-5 · 7)', () => {
  it('Markdown 단축이 서식으로 바뀐다', async () => {
    const { doc, editor } = await openPrd();
    const typed: [string, Partial<PrdNode>][] = [
      ['## 목표', { type: 'heading', attrs: { level: 2 } }],
      ['- 하나', { type: 'bullet_list' }],
      ['1. 첫째', { type: 'ordered_list' }],
      ['> 인용', { type: 'blockquote' }],
      ['``` 코드', { type: 'code_block' }],
      ['--- ', { type: 'horizontal_rule' }],
    ];
    for (const [index, [text]] of typed.entries()) {
      await editor(index + 1).click();
      await userEvent.keyboard(text);
    }
    for (const [index, [, expected]] of typed.entries()) {
      await expect.poll(() => bodyOf(doc, index)[0]).toMatchObject(expected);
    }
  });

  it('⌘Z가 본문 입력을 되돌린다 (C-10)', async () => {
    const { doc, editor } = await openPrd();
    await editor(1).click();
    await userEvent.keyboard('되돌릴 글');
    await expect.poll(() => textOf(bodyOf(doc, 0))).toBe('되돌릴 글');
    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await expect.poll(() => textOf(bodyOf(doc, 0))).toBe('');
    await userEvent.keyboard(`{${MOD}>}{Shift>}z{/Shift}{/${MOD}}`);
    await expect.poll(() => textOf(bodyOf(doc, 0))).toBe('되돌릴 글');
  });
});

describe('/ 블록 메뉴 (PRD-6 · PRD+3)', () => {
  it('걸러지고, 없으면 안내, 방향키 · Enter로 고르고 Esc로 닫는다', async () => {
    const { doc, screen, editor } = await openPrd();
    await editor(1).click();
    await userEvent.keyboard('/');
    const menu = screen.getByRole('listbox', { name: '블록 메뉴' });
    await expect.element(menu).toBeVisible();
    expect(menu.getByRole('option').all()).toHaveLength(BLOCK_COUNT);

    await userEvent.keyboard('제목');
    await expect
      .poll(() => menu.getByRole('option').all())
      .toHaveLength(HEADING_COUNT);
    await userEvent.keyboard('없는');
    await expect
      .element(menu.getByText('일치하는 블록이 없습니다'))
      .toBeVisible();
    await userEvent.keyboard('{Backspace}{Backspace}{ArrowDown}');
    await expect
      .element(menu.getByRole('option', { name: '제목 2' }))
      .toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Enter}');
    await expect.element(menu).not.toBeInTheDocument();
    await userEvent.keyboard('소제목');
    await expect
      .poll(() => bodyOf(doc, 0)[0])
      .toMatchObject({ type: 'heading', attrs: { level: 2 } });
    expect(textOf(bodyOf(doc, 0))).toBe('소제목');

    await editor(2).click();
    await userEvent.keyboard('/{Escape}');
    await expect.element(menu).not.toBeInTheDocument();
    expect(textOf(bodyOf(doc, 1))).toBe('/');
  });

  it('`/표`는 머리 행 포함 3행 × 2열 표, `＋ 행 추가`로 행을 더한다', async () => {
    const { doc, screen, editor } = await openPrd();
    await editor(1).click();
    await userEvent.keyboard('/표{Enter}');
    const rowsOf = () => {
      const table = bodyOf(doc, 0).find(
        (node) => node.type === PrdNodeType.enum.table,
      );
      return table && 'content' in table ? table.content : [];
    };
    await expect.poll(() => rowsOf()).toHaveLength(TABLE_ROWS);
    const [header, body] = rowsOf();
    expect(header && 'content' in header && header.content).toHaveLength(
      TABLE_COLUMNS,
    );
    expect(header && 'content' in header && header.content[0]?.type).toBe(
      'table_header',
    );
    expect(body && 'content' in body && body.content[0]?.type).toBe(
      'table_cell',
    );

    await screen.getByRole('button', { name: '＋ 행 추가' }).click();
    await expect.poll(() => rowsOf()).toHaveLength(TABLE_ROWS + 1);
  });
});
