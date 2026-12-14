import { prdSectionBody, selectPrdSections } from '@polaris/doc-model';
import { PrdNodeType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import * as Y from 'yjs';
import {
  bodyOf,
  openPrd,
  seededDoc,
  textOf,
} from '@/editors/prd/testing/prd-page';

const N = PrdNodeType.enum;
const BLOCK_COUNT = 16;
const LAST_BLOCK = '인라인 코드';
/** ProseMirror처럼 Mac이면 ⌘, 아니면 Ctrl */
const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
const UNDO = `{${MOD}>}z{/${MOD}}`;
const SELECTED_BLOCK = '.ProseMirror-selectednode';
const LIST_TEXT = '항목';
/** 입력 직후 첫 방향키가 사라질 때가 있다. 목록이 절 첫 블록이라 더 눌러도 맨 앞에 멈춘다 */
const EXTRA_ARROWS = 2;

function hintsIn(element: Element): (string | null)[] {
  return Array.from(element.querySelectorAll('[data-placeholder]')).map(
    (node) => node.getAttribute('data-placeholder'),
  );
}

/** 절 본문 맨 앞에 글 문단을 둔다. 내 편집이 아니라 ⌘Z 대상이 아니다 */
function seedParagraphs(doc: Y.Doc, index: number, texts: string[]): void {
  const section = selectPrdSections(doc)[index];
  const body = section && prdSectionBody(doc, section.id);
  body?.insert(
    0,
    texts.map((text) => {
      const paragraph = new Y.XmlElement(N.paragraph);
      paragraph.insert(0, [new Y.XmlText(text)]);
      return paragraph;
    }),
  );
}

describe('소제목 안내 (PRD-4 · W4-D8)', () => {
  it('사용자가 넣은 제목 아래에는 안내가 없고, 5절 처음 값 소제목 안내는 그대로다', async () => {
    const { editor } = await openPrd();
    await editor(2).click();
    await userEvent.keyboard('# 내 제목{Enter}');
    await expect.poll(() => hintsIn(editor(2).element())).toEqual([]);

    await editor(3).click();
    await userEvent.keyboard('/제목 2{Enter}새 제목{Enter}');
    await expect.poll(() => hintsIn(editor(3).element())).toEqual([]);

    expect(hintsIn(editor(5).element())).toEqual([
      '포함 범위를 입력하세요. /로 블록 넣기',
      '제외 범위를 입력하세요. /로 블록 넣기',
    ]);
  });
});

describe('/ 블록 메뉴 (PRD-6)', () => {
  it('방향키로 마지막 항목까지 내려가면 그 항목이 목록 안에 보인다', async () => {
    const { screen, editor } = await openPrd();
    await editor(1).click();
    await userEvent.keyboard('/');
    const menu = screen.getByRole('listbox', { name: '블록 메뉴' });
    await expect.element(menu).toBeVisible();
    await userEvent.keyboard('{ArrowDown}'.repeat(BLOCK_COUNT - 1));
    const last = menu.getByRole('option', { name: LAST_BLOCK });
    await expect.element(last).toHaveAttribute('aria-selected', 'true');

    await expect
      .poll(() => {
        const list = menu.element().getBoundingClientRect();
        const item = last.element().getBoundingClientRect();
        return item.top >= list.top && item.bottom <= list.bottom;
      })
      .toBe(true);
  });

  it('제목을 고르면 뒤에 빈 줄이 생기고 커서는 제목 안에 남는다', async () => {
    const { doc, editor } = await openPrd();
    await editor(1).click();
    await userEvent.keyboard('/제목 1{Enter}큰 제목');
    await expect
      .poll(() => bodyOf(doc, 0))
      .toMatchObject([
        { type: N.heading, attrs: { level: 1 } },
        { type: N.paragraph },
      ]);
    expect(textOf(bodyOf(doc, 0).slice(0, 1))).toBe('큰 제목');
    expect(bodyOf(doc, 0)).toHaveLength(2);
  });
});

describe('블록 맨 앞 Backspace (PRD+6)', () => {
  it('절 첫 블록의 빈 제목 · 목록 · 인용은 문단으로 돌아간다', async () => {
    const { doc, editor } = await openPrd();
    const cases: [number, string][] = [
      [1, '/제목 2'],
      [2, '/글머리'],
      [3, '/인용'],
      [7, '/코드'],
    ];
    for (const [number, typed] of cases) {
      await editor(number).click();
      await userEvent.keyboard(`${typed}{Enter}{Backspace}`);
    }
    for (const [number] of cases) {
      await expect
        .poll(() => bodyOf(doc, number - 1)[0])
        .toMatchObject({ type: N.paragraph });
    }
  });

  it('앞에 블록이 있어도 합치지 않고, 글이 있는 블록도 맨 앞이면 꺼낸다', async () => {
    const { doc, editor } = await openPrd();
    await editor(2).click();
    await userEvent.keyboard('앞 줄{Enter}/제목 1{Enter}{Backspace}');
    await expect
      .poll(() => bodyOf(doc, 1).slice(0, 2))
      .toMatchObject([{ type: N.paragraph }, { type: N.paragraph }]);
    expect(textOf(bodyOf(doc, 1))).toBe('앞 줄');

    await editor(3).click();
    await userEvent.keyboard(`- ${LIST_TEXT}`);
    await expect.poll(() => textOf(bodyOf(doc, 2))).toBe(LIST_TEXT);
    await userEvent.keyboard(
      `${'{ArrowLeft}'.repeat(LIST_TEXT.length + EXTRA_ARROWS)}{Backspace}`,
    );
    await expect
      .poll(() => bodyOf(doc, 2)[0])
      .toMatchObject({ type: N.paragraph });
    expect(textOf(bodyOf(doc, 2))).toBe(LIST_TEXT);
  });
});

describe('블록 손잡이 (PRD+6)', () => {
  it('블록에 마우스를 올리면 손잡이, 누르면 블록이 강조되고 메뉴에 지금 종류 ✓ · 바꾸기 · 삭제, ⌘Z로 되돌린다', async () => {
    const doc = seededDoc();
    seedParagraphs(doc, 0, ['첫 블록', '둘째 블록']);
    const { screen, editor } = await openPrd(doc);
    const handle = screen.getByRole('button', { name: '블록 손잡이' });
    await expect.element(handle).not.toBeInTheDocument();

    await userEvent.hover(editor(1).getByText('첫 블록'));
    await expect.element(handle).toBeVisible();
    await handle.click();
    await expect
      .poll(
        () => editor(1).element().querySelector(SELECTED_BLOCK)?.textContent,
      )
      .toBe('첫 블록');
    const menu = screen.getByRole('menu', { name: '블록 편집' });
    await expect.element(menu).toBeVisible();
    await expect
      .element(menu.getByRole('menuitemradio', { name: '텍스트' }))
      .toHaveAttribute('aria-checked', 'true');
    await expect
      .element(menu.getByRole('menuitem', { name: '삭제' }))
      .toBeVisible();

    await menu.getByRole('menuitemradio', { name: '제목 2' }).click();
    await expect
      .poll(() => bodyOf(doc, 0)[0])
      .toMatchObject({ type: N.heading, attrs: { level: 2 } });
    expect(textOf(bodyOf(doc, 0).slice(0, 1))).toBe('첫 블록');

    await userEvent.keyboard(UNDO);
    await expect
      .poll(() => bodyOf(doc, 0)[0])
      .toMatchObject({ type: N.paragraph });

    await userEvent.hover(editor(1).getByText('첫 블록'));
    await handle.click();
    await menu.getByRole('menuitemradio', { name: '글머리 목록' }).click();
    await expect
      .poll(() => bodyOf(doc, 0)[0])
      .toMatchObject({ type: N.bullet_list });
    await userEvent.hover(editor(1).getByText('첫 블록'));
    await handle.click();
    await expect
      .element(menu.getByRole('menuitemradio', { name: '글머리 목록' }))
      .toHaveAttribute('aria-checked', 'true');
    await menu.getByRole('menuitemradio', { name: '텍스트' }).click();
    await expect
      .poll(() => bodyOf(doc, 0)[0])
      .toMatchObject({ type: N.paragraph });

    await userEvent.hover(editor(1).getByText('둘째 블록'));
    await handle.click();
    await menu.getByRole('menuitem', { name: '삭제' }).click();
    await expect.poll(() => textOf(bodyOf(doc, 0))).toBe('첫 블록');
    await userEvent.keyboard(UNDO);
    await expect.poll(() => textOf(bodyOf(doc, 0))).toBe('첫 블록둘째 블록');
  });

  it('키보드로 손잡이(Tab) · 메뉴(Enter · 방향키 · Esc)를 쓴다', async () => {
    const doc = seededDoc();
    seedParagraphs(doc, 0, ['키보드 블록']);
    const { screen, editor } = await openPrd(doc);
    await editor(1).getByText('키보드 블록').click();
    await userEvent.keyboard('{Tab}');
    const handle = screen.getByRole('button', { name: '블록 손잡이' });
    await expect.element(handle).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    const menu = screen.getByRole('menu', { name: '블록 편집' });
    await expect.element(menu).toBeVisible();
    await expect
      .element(menu.getByRole('menuitemradio', { name: '텍스트' }))
      .toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu).not.toBeInTheDocument();
    await expect.element(handle).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    await expect
      .element(menu.getByRole('menuitemradio', { name: '텍스트' }))
      .toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect
      .poll(() => bodyOf(doc, 0)[0])
      .toMatchObject({ type: N.heading, attrs: { level: 1 } });
    expect(textOf(bodyOf(doc, 0))).toBe('키보드 블록');
  });
});
