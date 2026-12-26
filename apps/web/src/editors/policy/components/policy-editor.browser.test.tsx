import {
  addPolicyRow,
  addPolicyTable,
  ensureSchemaVersion,
  type PolicyTableView,
  selectCanvasNodes,
  selectPolicyTable,
} from '@polaris/doc-model';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { PolicyEditor } from '@/editors/policy';
import { useDocUndo } from '@/shared/undo';
import {
  composeWithEnter,
  endComposing,
} from '@/shared/testing/composing-enter';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

/** 캔버스를 쓰는 데스크톱 폭(도구 모음과 확대 조절이 겹치지 않게) */
const VIEWPORT = { width: 1280, height: 900 };
const BOX = { width: 1200, height: 760 };
const DRAG = { x: 80, y: 60 };
const DRAG_STEPS = 10;

function Editor({ doc }: { doc: Y.Doc }) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} data-testid="editor" style={BOX}>
      <PolicyEditor doc={doc} undoOrigin={undoOrigin} />
    </div>
  );
}

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

/** 표 하나 + 행 둘(실행 취소 대상이 아니게 origin 없이) */
function docWithTable() {
  const doc = newDoc();
  const { tableId } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 0, y: 0 },
  });
  addPolicyRow(doc, tableId);
  return { doc, tableId };
}

function tableOf(doc: Y.Doc, id: string): PolicyTableView {
  const table = selectPolicyTable(doc, id);
  if (!table) {
    throw new Error('표가 없다');
  }
  return table;
}

describe('정책 정의표 편집기', () => {
  useViewport(VIEWPORT);

  it('빈 문서(C23) → 표 추가(POL-2): 기본 열 · 빈 행 하나, 도구 모음의 CSV 가져오기 · 관계 연결이 켜져 있다', async () => {
    const doc = newDoc();
    const screen = await render(<Editor doc={doc} />);
    await expect
      .element(screen.getByText('아직 정책 표가 없습니다'))
      .toBeVisible();
    await expect
      .element(screen.getByText('표 0 · 표 관계 0 · 행 관계 0'))
      .toBeVisible();
    expect(
      screen.getByRole('toolbar', { name: '캔버스 도구' }).elements(),
    ).toHaveLength(0);

    await screen.getByRole('button', { name: '표 추가' }).click();
    await screen.getByRole('textbox', { name: '표 이름' }).fill('회원 정책');
    await screen.getByRole('button', { name: '추가', exact: true }).click();

    const grid = screen.getByRole('grid', { name: '회원 정책 표' });
    await expect.element(grid).toBeVisible();
    const headers = grid
      .getByRole('columnheader')
      .elements()
      .map((el) => el.textContent);
    expect(headers).toEqual([
      '#',
      '정책 코드',
      '정책명',
      '세부 항목',
      '소개',
      '정책 정의',
    ]);
    expect(grid.getByRole('rowheader').elements()).toHaveLength(1);
    await expect
      .element(screen.getByText('표 1 · 표 관계 0 · 행 관계 0'))
      .toBeVisible();

    const toolbar = screen.getByRole('toolbar', { name: '캔버스 도구' });
    await expect
      .element(toolbar.getByRole('button', { name: 'CSV 가져오기' }))
      .toBeEnabled();
    await expect
      .element(toolbar.getByRole('button', { name: '관계 연결' }))
      .toBeEnabled();
  });

  it('연결 없는 행을 골라 Delete로 바로 지우고 ⌘Z로 되살린다(AC-PE-05)', async () => {
    const { doc, tableId } = docWithTable();
    const screen = await render(<Editor doc={doc} />);
    const grid = screen.getByRole('grid', { name: '회원 표' });
    await vi.waitFor(() =>
      expect(grid.getByRole('rowheader').elements()).toHaveLength(2),
    );

    await grid.getByRole('rowheader', { name: '2행' }).click();
    await expect
      .element(screen.getByRole('button', { name: '선택 행 삭제' }))
      .toBeVisible();
    await userEvent.keyboard('{Delete}');
    await vi.waitFor(() =>
      expect(grid.getByRole('rowheader').elements()).toHaveLength(1),
    );
    expect(tableOf(doc, tableId).rows).toHaveLength(1);

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(grid.getByRole('rowheader').elements()).toHaveLength(2),
    );
  });

  it('열 이름은 한글 조합 중 Enter로 확정되지 않고, 조합이 끝난 뒤 Enter로 확정된다(POL-25)', async () => {
    const { doc, tableId } = docWithTable();
    const screen = await render(<Editor doc={doc} />);
    const titleOf = () => tableOf(doc, tableId).columns[1]!.title;
    await screen
      .getByRole('columnheader', { name: '정책명' })
      .getByText('정책명')
      .dblClick();
    const title = screen.getByRole('textbox', { name: '열 이름' });
    await expect.element(title).toHaveFocus();
    await title.fill('');

    await composeWithEnter('규칙');
    await expect.element(title).toHaveFocus();
    expect(titleOf()).toBe('정책명');
    await endComposing('규칙');
    await userEvent.keyboard('{Enter}');
    await expect.element(title).not.toBeInTheDocument();
    expect(titleOf()).toBe('규칙');
  });

  it('정책 코드 칸이 든 범위는 `셀 병합`이 꺼지고, 아닌 범위는 병합된다(AC-PE-15)', async () => {
    const { doc, tableId } = docWithTable();
    const screen = await render(<Editor doc={doc} />);
    const merge = screen.getByRole('button', { name: '셀 병합' });

    await screen.getByRole('gridcell', { name: '1행 정책 코드' }).click();
    await screen
      .getByRole('gridcell', { name: '2행 정책명' })
      .click({ modifiers: ['Shift'] });
    await expect.element(merge).toBeDisabled();

    await screen.getByRole('gridcell', { name: '1행 세부 항목' }).click();
    await screen
      .getByRole('gridcell', { name: '2행 소개' })
      .click({ modifiers: ['Shift'] });
    await expect.element(merge).toBeEnabled();
    await merge.click();
    expect(tableOf(doc, tableId).merges).toHaveLength(1);
    expect(
      screen.getByRole('gridcell', { name: '2행 소개' }).elements(),
    ).toHaveLength(0);
  });

  it('표 제목을 끌어 옮긴다(POL-3)', async () => {
    const { doc } = docWithTable();
    const screen = await render(<Editor doc={doc} />);
    const editor = screen.getByTestId('editor');
    const title = screen.getByText('회원', { exact: true });
    await expect.element(title).toBeVisible();
    const from = title.element().getBoundingClientRect();
    const frame = editor.element().getBoundingClientRect();
    await userEvent.dragAndDrop(title, editor, {
      targetPosition: {
        x: from.left - frame.left + from.width / 2 + DRAG.x,
        y: from.top - frame.top + from.height / 2 + DRAG.y,
      },
      steps: DRAG_STEPS,
    });
    await vi.waitFor(() => {
      const [node] = selectCanvasNodes(doc);
      expect(node?.x).toBeGreaterThan(0);
      expect(node?.y).toBeGreaterThan(0);
    });
  });
});
