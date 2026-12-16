import {
  addPolicyRow,
  addPolicyTable,
  ensureSchemaVersion,
} from '@polaris/doc-model';
import { useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import {
  centerOf,
  cursorAt,
  cursorOver,
  hitAt,
  zoomOutTo,
} from '@/editors/canvas/testing/cursor';
import { PolicyEditor } from '@/editors/policy';
import { useDocUndo } from '@/shared/undo';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 900 };
const BOX = { width: 1200, height: 760 };
const EMPTY_OFFSET = 20;
const MIN_HANDLE_ZOOM_PERCENT = 40;
const TITLE_EDGE_PX = 4;
const NEAR_HANDLE_PX = 6;

function Editor({ doc }: { doc: Y.Doc }) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} data-testid="editor" style={BOX}>
      <PolicyEditor doc={doc} undoOrigin={undoOrigin} />
    </div>
  );
}

function docWithTable(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  const { tableId } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 0, y: 0 },
  });
  addPolicyRow(doc, tableId);
  addPolicyRow(doc, tableId);
  return doc;
}

async function renderTable() {
  const screen = await render(<Editor doc={docWithTable()} />);
  const grid = screen.getByRole('grid', { name: '회원 표' });
  await expect.element(grid).toBeVisible();
  const pane = screen
    .getByTestId('editor')
    .element()
    .querySelector('.react-flow__pane')!;
  const box = pane.getBoundingClientRect();
  const empty = { x: box.x + EMPTY_OFFSET, y: box.y + EMPTY_OFFSET };
  return { screen, grid, empty };
}

describe('정책 정의표 캔버스 포인터 모양(C+9 · 이슈 193)', () => {
  useViewport(VIEWPORT);
  afterEach(() => userEvent.cleanup());

  it('표 위는 pointer, 제목은 grab, 연결점 위는 crosshair, 빈 곳은 IA처럼 grab', async () => {
    const { screen, grid, empty } = await renderTable();
    const card = screen.getByTestId('policy-table').element();

    expect(cursorAt(empty)).toBe('grab');
    expect(
      cursorOver(grid.getByRole('gridcell', { name: '1행 정책명' }).element()),
    ).toBe('pointer');
    expect(cursorOver(page.getByText('회원', { exact: true }).element())).toBe(
      'grab',
    );
    expect(
      cursorAt({ x: card.getBoundingClientRect().x + 2, y: centerOf(card).y }),
    ).toBe('pointer');
    expect(
      cursorOver(grid.getByLabelText('1행 연결점', { exact: true }).element()),
    ).toBe('crosshair');
  });

  it('글자를 고치는 셀은 text', async () => {
    const { grid } = await renderTable();
    const cell = grid.getByRole('gridcell', { name: '1행 정책명' });

    await cell.click();
    const editor = cell.getByRole('textbox');
    await expect.element(editor).toHaveFocus();
    expect(cursorOver(editor.element())).toBe('text');
    expect(
      cursorOver(grid.getByRole('gridcell', { name: '2행 정책명' }).element()),
    ).toBe('pointer');
  });

  it('연결점이 보이는 가장 작은 배율에서 행 연결점 가장자리는 crosshair, 표 제목 앞쪽은 연결점이 덮지 않는다', async () => {
    const { grid } = await renderTable();
    await zoomOutTo(MIN_HANDLE_ZOOM_PERCENT);
    const handle = grid.getByLabelText('1행 연결점', { exact: true }).element();
    const center = centerOf(handle);
    const near = { x: center.x + NEAR_HANDLE_PX, y: center.y };

    expect(hitAt(near)).toBe(handle);
    expect(cursorAt(near)).toBe('crosshair');

    const title = page.getByText('회원', { exact: true }).element();
    const titleBox = title.getBoundingClientRect();
    const titleStart = {
      x: titleBox.x + TITLE_EDGE_PX,
      y: centerOf(title).y,
    };
    expect(hitAt(titleStart)).toBe(title);
    expect(cursorAt(titleStart)).toBe('grab');
  });
});
