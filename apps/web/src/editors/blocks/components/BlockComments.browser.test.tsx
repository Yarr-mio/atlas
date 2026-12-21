import { PrdNodeType } from '@polaris/schema';
import { useEffect, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { type Locator, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import {
  ADD_COMMENT_LABEL,
  BlockCommentsProvider,
  BlockEditor,
  type BlockCommentMark,
  type BlockCommentSpot,
  type BlockEditorSetup,
  blockMenuItems,
  blockSchema,
  commentCountLabel,
} from '@/editors/blocks';

const N = PrdNodeType.enum;
const LABEL = '본문';
const MENU_ITEMS = blockMenuItems();
const FOCUS_CLASS = 'block-comment-focus';
const PANEL_TEXT = '댓글 창';
/** 개수 버튼 윗변과 블록 윗변이 같은 줄로 보이는 차이 */
const SAME_LINE_PX = 2;

const createSetup = (): BlockEditorSetup => ({
  schema: blockSchema,
  hintsOf: () => [],
});

function paragraph(text: string): Y.XmlElement {
  const node = new Y.XmlElement(N.paragraph);
  node.insert(0, [new Y.XmlText(text)]);
  return node;
}

function bulletList(items: readonly string[]): Y.XmlElement {
  const list = new Y.XmlElement(N.bullet_list);
  list.insert(
    0,
    items.map((text) => {
      const item = new Y.XmlElement(N.list_item);
      item.insert(0, [paragraph(text)]);
      return item;
    }),
  );
  return list;
}

function newBody(children: Y.XmlElement[]): Y.XmlFragment {
  const body = new Y.Doc().getXmlFragment('body');
  body.insert(0, children);
  return body;
}

const harness = {
  opened: [] as BlockCommentSpot[],
  setMarks: (_marks: BlockCommentMark[]) => {},
  setFocus: (_spot: BlockCommentSpot | null) => {},
};

function Harness({ body }: { body: Y.XmlFragment }) {
  const [marks, setMarks] = useState<BlockCommentMark[]>([]);
  const [focus, setFocus] = useState<BlockCommentSpot | null>(null);
  useEffect(() => {
    harness.setMarks = setMarks;
    harness.setFocus = setFocus;
  }, []);
  return (
    <BlockCommentsProvider
      value={{
        marks,
        focus,
        open: (spot) => {
          harness.opened.push(spot);
        },
        rowMarks: [],
        focusRow: null,
        openRow: () => {},
        close: () => setFocus(null),
        panel: <p>{PANEL_TEXT}</p>,
      }}
    >
      <BlockEditor
        body={body}
        label={LABEL}
        createSetup={createSetup}
        menuItems={MENU_ITEMS}
        handle={false}
        comments
      />
    </BlockCommentsProvider>
  );
}

async function openEditor(body: Y.XmlFragment) {
  harness.opened = [];
  const screen = await render(<Harness body={body} />);
  return { screen, editor: screen.getByRole('textbox', { name: LABEL }) };
}

/** 그 글이 든 블록에 마우스를 올리고 댓글 아이콘을 눌러 받은 위치 */
async function spotOf(
  screen: Awaited<ReturnType<typeof openEditor>>['screen'],
  text: string,
): Promise<BlockCommentSpot> {
  await userEvent.hover(screen.getByText(text));
  await screen.getByRole('button', { name: ADD_COMMENT_LABEL }).click();
  const spot = harness.opened.at(-1);
  if (!spot) {
    throw new Error('댓글 아이콘이 위치를 주지 않았습니다');
  }
  return spot;
}

function markAt(spot: BlockCommentSpot, open = true): BlockCommentMark {
  return { threadId: crypto.randomUUID(), position: spot.position, open };
}

/** 개수 버튼과 블록이 같은 줄에 있다(다시 그려 요소가 바뀌어도 매번 새로 찾는다) */
async function expectSameLine(button: Locator, block: Locator) {
  await expect.element(button).toBeVisible();
  await expect
    .poll(() =>
      Math.abs(
        button.element().getBoundingClientRect().top -
          block.element().getBoundingClientRect().top,
      ),
    )
    .toBeLessThanOrEqual(SAME_LINE_PX);
}

describe('블록 여백 댓글 (CM-1)', () => {
  it('블록에 마우스를 올리면 댓글 아이콘, 미해결 대화가 있으면 그 블록 옆에 개수 버튼', async () => {
    const { screen } = await openEditor(
      newBody([paragraph('첫째'), paragraph('둘째')]),
    );
    const spot = await spotOf(screen, '둘째');
    harness.setMarks([markAt(spot), markAt(spot), markAt(spot, false)]);
    await expectSameLine(
      screen.getByRole('button', { name: commentCountLabel(2) }),
      screen.getByText('둘째'),
    );
  });

  it('앞에 블록이 늘어도 위치가 그 블록을 따라간다', async () => {
    const body = newBody([paragraph('첫째'), paragraph('둘째')]);
    const { screen } = await openEditor(body);
    const spot = await spotOf(screen, '둘째');
    harness.setMarks([markAt(spot)]);
    const count = screen.getByRole('button', { name: commentCountLabel(1) });
    await expect.element(count).toBeVisible();

    body.insert(0, [paragraph('새 첫 블록'), paragraph('또 하나')]);
    await expect.element(screen.getByText('또 하나')).toBeVisible();
    await expectSameLine(count, screen.getByText('둘째'));
  });

  it('목록은 항목마다 댓글을 단다', async () => {
    const { screen } = await openEditor(
      newBody([bulletList(['항목 하나', '항목 둘'])]),
    );
    const first = await spotOf(screen, '항목 하나');
    const second = await spotOf(screen, '항목 둘');
    expect(first.position).not.toBe(second.position);
    harness.setMarks([markAt(second)]);
    await expectSameLine(
      screen.getByRole('button', { name: commentCountLabel(1) }),
      screen.getByText('항목 둘'),
    );
  });

  it('창이 열린 블록은 가림막 위로 띄우고 그 아래에 창을 그린다(CM-4a)', async () => {
    const { screen } = await openEditor(
      newBody([paragraph('첫째'), paragraph('둘째')]),
    );
    const spot = await spotOf(screen, '둘째');
    harness.setFocus(spot);
    await expect.element(screen.getByText(PANEL_TEXT)).toBeVisible();
    await expect
      .poll(() =>
        screen.getByText('둘째').element().classList.contains(FOCUS_CLASS),
      )
      .toBe(true);
    expect(
      screen.getByText('첫째').element().classList.contains(FOCUS_CLASS),
    ).toBe(false);

    harness.setFocus(null);
    await expect.element(screen.getByText(PANEL_TEXT)).not.toBeInTheDocument();
  });
});
