import { prdBodyJson } from '@polaris/doc-model';
import { PrdNodeType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import {
  BlockEditor,
  type BlockEditorSetup,
  blockMenuItems,
  blockSchema,
  emptyDocHint,
} from '@/editors/blocks';

const N = PrdNodeType.enum;
const LABEL = '셀 본문';
const HINT = '내용을 입력하세요';
const BODY_FIELD = 'body';
const MENU_ITEMS = blockMenuItems();
const LAST_ITEM = '인라인 코드';
const SEEDED_TEXT = '첫 블록';
const PLACEHOLDER_ATTR = 'data-placeholder';

/** 정책 셀처럼: 기본 스키마 · 빈 본문 안내 하나 · 표 · 이미지 없는 메뉴 · 손잡이 없음 */
const createSetup = (): BlockEditorSetup => ({
  schema: blockSchema,
  hintsOf: (doc) => {
    const spot = emptyDocHint(doc, HINT);
    return spot ? [spot] : [];
  },
});

function newBody(texts: readonly string[] = []): Y.XmlFragment {
  const body = new Y.Doc().getXmlFragment(BODY_FIELD);
  body.insert(
    0,
    texts.map((text) => {
      const paragraph = new Y.XmlElement(N.paragraph);
      paragraph.insert(0, [new Y.XmlText(text)]);
      return paragraph;
    }),
  );
  return body;
}

async function openEditor(body = newBody()) {
  const screen = await render(
    <BlockEditor
      body={body}
      label={LABEL}
      createSetup={createSetup}
      menuItems={MENU_ITEMS}
      handle={false}
    />,
  );
  return { body, screen, editor: screen.getByRole('textbox', { name: LABEL }) };
}

describe('공통 블록 편집기 — 손잡이 끔 · 메뉴 항목 제한', () => {
  it('빈 본문에 받은 안내 문구를 띄운다', async () => {
    const { editor } = await openEditor();
    await expect
      .poll(() =>
        editor
          .element()
          .querySelector(`[${PLACEHOLDER_ATTR}]`)
          ?.getAttribute(PLACEHOLDER_ATTR),
      )
      .toBe(HINT);
  });

  it('손잡이를 끄면 블록에 마우스를 올려도 손잡이가 없다', async () => {
    const { screen, editor } = await openEditor(newBody([SEEDED_TEXT]));
    await userEvent.hover(editor.getByText(SEEDED_TEXT));
    await expect
      .element(screen.getByRole('button', { name: '블록 손잡이' }))
      .not.toBeInTheDocument();
  });

  it('`/` 메뉴에 표 · 이미지가 없고, 방향키로 마지막 항목까지 내려가면 그 항목이 보인다', async () => {
    const { screen, editor } = await openEditor();
    await editor.click();
    await userEvent.keyboard('/');
    const menu = screen.getByRole('listbox', { name: '블록 메뉴' });
    await expect.element(menu).toBeVisible();
    expect(
      menu
        .getByRole('option')
        .elements()
        .map((option) => option.textContent),
    ).toEqual(MENU_ITEMS.map((item) => item.label));
    await expect
      .element(menu.getByRole('option', { name: '표', exact: true }))
      .not.toBeInTheDocument();
    await expect
      .element(menu.getByRole('option', { name: '이미지' }))
      .not.toBeInTheDocument();

    await userEvent.keyboard('{ArrowDown}'.repeat(MENU_ITEMS.length - 1));
    const last = menu.getByRole('option', { name: LAST_ITEM });
    await expect.element(last).toHaveAttribute('aria-selected', 'true');
    await expect
      .poll(() => {
        const list = menu.element().getBoundingClientRect();
        const item = last.element().getBoundingClientRect();
        return item.top >= list.top && item.bottom <= list.bottom;
      })
      .toBe(true);
  });

  it('제목을 고르면 뒤에 빈 줄이 생기고, 맨 앞 Backspace로 텍스트로 돌아간다', async () => {
    const { body, editor } = await openEditor();
    await editor.click();
    await userEvent.keyboard('/제목 2{Enter}');
    await expect
      .poll(() => prdBodyJson(body))
      .toMatchObject([
        { type: N.heading, attrs: { level: 2 } },
        { type: N.paragraph },
      ]);
    expect(prdBodyJson(body)).toHaveLength(2);

    await userEvent.keyboard('{Backspace}');
    await expect
      .poll(() => prdBodyJson(body).map((node) => node.type))
      .toEqual([N.paragraph, N.paragraph]);
  });
});
