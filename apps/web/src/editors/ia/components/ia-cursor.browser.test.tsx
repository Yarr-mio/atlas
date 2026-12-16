import {
  addIaNode,
  ensureSchemaVersion,
  seedIa,
  selectIaNodes,
} from '@polaris/doc-model';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import {
  centerOf,
  cursorAt,
  cursorOver,
  hitAt,
  moveTo,
  zoomOutTo,
} from '@/editors/canvas/testing/cursor';
import { IaEditor } from '@/editors/ia';
import { useDocUndo } from '@/shared/undo';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 900 };
const BOX = { width: 1200, height: 760 };
const EMPTY_OFFSET = 20;
const PAN_PX = 40;
const MIN_HANDLE_ZOOM_PERCENT = 40;
const NEAR_HANDLE_PX = 6;

function Editor({ doc }: { doc: Y.Doc }) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} data-testid="editor" style={BOX}>
      <IaEditor doc={doc} undoOrigin={undoOrigin} />
    </div>
  );
}

function tree(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedIa(doc, '알림톡');
  const root = selectIaNodes(doc)[0]!.id;
  addIaNode(doc, { parent: root, title: '홈' });
  addIaNode(doc, { parent: root, title: '마이' });
  return doc;
}

async function renderTree() {
  const screen = await render(<Editor doc={tree()} />);
  const home = screen.getByRole('group', { name: '홈 항목', exact: true });
  await expect.element(home).toBeVisible();
  const pane = page.elementLocator(
    screen.getByTestId('editor').element().querySelector('.react-flow__pane')!,
  );
  const box = pane.element().getBoundingClientRect();
  const empty = { x: box.x + EMPTY_OFFSET, y: box.y + EMPTY_OFFSET };
  return { screen, home, pane, empty };
}

describe('IA 캔버스 포인터 모양(C+9 기준 · 이슈 193)', () => {
  useViewport(VIEWPORT);
  afterEach(() => userEvent.cleanup());

  it('빈 곳은 grab(끌면 grabbing), 항목 위는 pointer, 연결점 위는 crosshair', async () => {
    const { screen, home, pane, empty } = await renderTree();

    expect(cursorAt(empty)).toBe('grab');
    expect(cursorOver(home.element())).toBe('pointer');
    await userEvent.hover(home);
    expect(
      cursorOver(
        screen.getByLabelText('홈 오른쪽 연결점', { exact: true }).element(),
      ),
    ).toBe('crosshair');

    const moved = { x: empty.x + PAN_PX, y: empty.y + PAN_PX };
    await moveTo(pane, empty);
    await userEvent.pointer([{ keys: '[MouseLeft>]' }]);
    await moveTo(pane, moved);
    await vi.waitFor(() => expect(cursorAt(moved)).toBe('grabbing'));
    await userEvent.pointer([{ keys: '[/MouseLeft]' }]);
  });

  it('축소해도 연결점 가장자리 근처에서 crosshair', async () => {
    const { screen, home } = await renderTree();
    await zoomOutTo(MIN_HANDLE_ZOOM_PERCENT);
    await userEvent.hover(home);
    const handle = screen
      .getByLabelText('홈 왼쪽 연결점', { exact: true })
      .element();
    const center = centerOf(handle);

    for (const near of [
      { x: center.x - NEAR_HANDLE_PX, y: center.y },
      { x: center.x - NEAR_HANDLE_PX, y: center.y - NEAR_HANDLE_PX / 2 },
    ]) {
      expect(hitAt(near)).toBe(handle);
      expect(cursorAt(near)).toBe('crosshair');
    }
  });
});
