import {
  addPolicyRelation,
  addPolicyRow,
  addPolicyTable,
  ensureSchemaVersion,
  selectPolicyRelations,
  selectPolicyTable,
} from '@polaris/doc-model';
import { PolicyRelationKind } from '@polaris/schema';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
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
import { FixedPanelSlot } from '@/editors/canvas/testing/panel-layout';

const VIEWPORT = { width: 1440, height: 900 };
const BOX = { width: 1400, height: 760 };
const PANEL_WIDTH = 360;
const DRAG_STEPS = 10;
const BEND_DRAG = { x: 0, y: 60 };
/** 오른쪽에 떨어진 표 자리 · 선 끝과 연결점 가운데의 허용 오차(px) */
const FAR_RIGHT = 1200;
const END_TOLERANCE = 3;

/** 문서 화면처럼 오른쪽 패널 자리를 둔다(DocumentLayout) */
function Editor({ doc }: { doc: Y.Doc }) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} data-testid="editor" style={{ ...BOX, display: 'flex' }}>
      <FixedPanelSlot width={PANEL_WIDTH}>
        <PolicyEditor doc={doc} undoOrigin={undoOrigin} />
      </FixedPanelSlot>
    </div>
  );
}

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

/** 표 하나 + 행 셋 */
function docWithRows() {
  const doc = newDoc();
  const { tableId } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 0, y: 0 },
  });
  addPolicyRow(doc, tableId);
  addPolicyRow(doc, tableId);
  const rows = selectPolicyTable(doc, tableId)!.rows.map((row) => row.id);
  return { doc, tableId, rows };
}

const relationsOf = (doc: Y.Doc) => selectPolicyRelations(doc);

describe('정책 관계선', () => {
  useViewport(VIEWPORT);

  it('`관계 연결` → 표 머리 → 표 머리로 표 관계를 만들고 이름을 붙인다. 같은 쌍은 막고 Esc로 취소한다(POL-7)', async () => {
    const doc = newDoc();
    addPolicyTable(doc, { title: '회원', at: { x: 0, y: 0 } });
    addPolicyTable(doc, { title: '공고', at: { x: 0, y: 360 } });
    const screen = await render(<Editor doc={doc} />);
    const link = screen.getByRole('button', { name: '관계 연결' });

    await link.click();
    await expect.element(link).toHaveAttribute('aria-pressed', 'true');
    await screen
      .getByRole('button', { name: '회원 표 머리 시작으로 고르기' })
      .click();
    await expect
      .element(
        screen
          .getByRole('button', { name: '1행 연결점 대상으로 고르기' })
          .first(),
      )
      .toBeDisabled();
    await screen
      .getByRole('button', { name: '공고 표 머리 대상으로 고르기' })
      .click();

    await vi.waitFor(() => expect(relationsOf(doc)).toHaveLength(1));
    expect(relationsOf(doc)[0]!.kind).toBe(PolicyRelationKind.enum.table);
    await expect
      .element(screen.getByText('표 2 · 표 관계 1 · 행 관계 0'))
      .toBeVisible();
    const name = screen.getByRole('textbox', { name: '관계 이름' });
    await expect.element(name).toHaveFocus();
    await userEvent.keyboard('가입 후 공고');
    expect(relationsOf(doc)[0]!.title).toBe('가입 후 공고');
    await expect.element(screen.getByText('표 관계')).toBeVisible();
    await expect.element(screen.getByText('표 · 회원')).toBeVisible();

    await link.click();
    await screen
      .getByRole('button', { name: '공고 표 머리 시작으로 고르기' })
      .click();
    await screen
      .getByRole('button', { name: '회원 표 머리 대상으로 고르기' })
      .click();
    await expect
      .element(screen.getByText('이미 연결된 쌍입니다', { exact: false }))
      .toBeVisible();
    expect(relationsOf(doc)).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await expect.element(link).toHaveAttribute('aria-pressed', 'false');
  });

  it('행 연결점을 끌어 같은 표 안 두 행을 잇는다(POL-8 · AC-PE-15). 누른 연결점은 Esc로 취소한다', async () => {
    const { doc, tableId, rows } = docWithRows();
    const screen = await render(<Editor doc={doc} />);
    const first = screen.getByLabelText('1행 연결점', { exact: true });
    const second = screen.getByLabelText('2행 연결점', { exact: true });
    const third = screen.getByLabelText('3행 연결점', { exact: true });
    await expect.element(first).toBeInTheDocument();

    await userEvent.dragAndDrop(first, second, { steps: DRAG_STEPS });
    await vi.waitFor(() => expect(relationsOf(doc)).toHaveLength(1));
    const [relation] = relationsOf(doc);
    expect(relation).toMatchObject({
      kind: PolicyRelationKind.enum.row,
      from: { id: rows[0], table: tableId },
      to: { id: rows[1], table: tableId },
    });
    await expect
      .element(screen.getByText('표 1 · 표 관계 0 · 행 관계 1'))
      .toBeVisible();

    await third.click();
    await userEvent.keyboard('{Escape}');
    await first.click();
    expect(relationsOf(doc)).toHaveLength(1);
  });

  it('실제 포인터로 행 연결점을 끌어 놓으면 새 선이 골라지고 패널 이름 칸에 커서가 간다(POL-8 · H3)', async () => {
    const { doc, rows } = docWithRows();
    const screen = await render(<Editor doc={doc} />);
    const first = screen.getByLabelText('1행 연결점', { exact: true });
    const third = screen.getByLabelText('3행 연결점', { exact: true });
    await expect.element(first).toBeInTheDocument();

    await userEvent.pointer([
      { target: first },
      { keys: '[MouseLeft>]' },
      { target: third },
      { keys: '[/MouseLeft]' },
    ]);

    await vi.waitFor(() => expect(relationsOf(doc)).toHaveLength(1));
    expect(relationsOf(doc)[0]!.to.id).toBe(rows[2]);
    await expect.element(screen.getByText('관계선 속성')).toBeVisible();
    await expect
      .element(screen.getByRole('textbox', { name: '관계 이름' }))
      .toHaveFocus();
  });

  it('오른쪽에 떨어진 표로 가는 표 관계선은 그 표 머리 왼쪽 연결점으로 들어간다(D11)', async () => {
    const doc = newDoc();
    const { tableId: from } = addPolicyTable(doc, {
      title: '회원',
      at: { x: 0, y: 0 },
    });
    const { tableId: to } = addPolicyTable(doc, {
      title: '공고',
      at: { x: FAR_RIGHT, y: 0 },
    });
    addPolicyRelation(doc, {
      kind: PolicyRelationKind.enum.table,
      from,
      to,
      title: '참조',
    });
    const screen = await render(<Editor doc={doc} />);
    await screen.getByText('참조', { exact: true }).click();
    const ends = screen.getByTestId('canvas-edge-end');
    await expect.element(ends.first()).toBeInTheDocument();

    const centerOf = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    };
    const [start, end] = ends.elements().map(centerOf);
    const entry = centerOf(
      screen.getByLabelText('공고 표 왼쪽 연결점', { exact: true }).element(),
    );
    const exit = centerOf(
      screen.getByLabelText('회원 표 연결점', { exact: true }).element(),
    );
    expect(Math.abs(end!.x - entry.x)).toBeLessThan(END_TOLERANCE);
    expect(Math.abs(end!.y - entry.y)).toBeLessThan(END_TOLERANCE);
    expect(Math.abs(start!.x - exit.x)).toBeLessThan(END_TOLERANCE);

    const pill = screen.getByText('참조', { exact: true }).element();
    const style = getComputedStyle(pill);
    expect(style.borderTopStyle).toBe('solid');
    expect(parseFloat(style.borderTopLeftRadius)).toBeGreaterThanOrEqual(
      pill.getBoundingClientRect().height / 2,
    );
  });

  it('관계선을 누르면 패널이 열리고, 이름이 실시간으로 바뀌고, `연결 삭제` 뒤 ⌘Z로 되살린다(POL-9)', async () => {
    const { doc, rows } = docWithRows();
    addPolicyRelation(doc, {
      kind: PolicyRelationKind.enum.row,
      from: rows[0]!,
      to: rows[2]!,
      title: '참조',
    });
    const screen = await render(<Editor doc={doc} />);

    await screen.getByText('참조', { exact: true }).click();
    const name = screen.getByRole('textbox', { name: '관계 이름' });
    await expect.element(name).toHaveValue('참조');
    await expect.element(screen.getByText('행 관계')).toBeVisible();
    await expect.element(screen.getByText('행 · 회원 1행')).toBeVisible();
    await name.fill('선행 조건');
    expect(relationsOf(doc)[0]!.title).toBe('선행 조건');
    await expect
      .element(screen.getByTestId('canvas-edge-label'))
      .toHaveTextContent('선행 조건');

    await screen.getByRole('button', { name: '연결 삭제' }).click();
    expect(relationsOf(doc)).toHaveLength(0);
    await expect.element(name).not.toBeInTheDocument();
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(relationsOf(doc)).toHaveLength(1));
  });

  it('선 이름은 한글 조합 중 Enter로 확정되지 않고, 조합이 끝난 뒤 Enter로 확정된다(POL-15)', async () => {
    const { doc, rows } = docWithRows();
    addPolicyRelation(doc, {
      kind: PolicyRelationKind.enum.row,
      from: rows[0]!,
      to: rows[2]!,
      title: '',
    });
    const screen = await render(<Editor doc={doc} />);
    const label = screen.getByTestId('canvas-edge-label');
    screen
      .getByTestId('editor')
      .element()
      .querySelector('.react-flow__edge-interaction')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await label.getByText('이름 없음').dblClick();
    const name = screen.getByRole('textbox', { name: '선 이름' });
    await expect.element(name).toHaveFocus();

    await composeWithEnter('참조');
    await expect.element(name).toHaveFocus();
    expect(relationsOf(doc)[0]!.title).toBe('');
    await endComposing('참조');
    await userEvent.keyboard('{Enter}');
    await expect.element(name).not.toBeInTheDocument();
    expect(relationsOf(doc)[0]!.title).toBe('참조');
  });

  it('고른 선의 끝점을 다른 연결점에 놓아 대상을 바꾸고, ◆로 곡선을 저장하고, Delete로 지운다(POL-15)', async () => {
    const { doc, rows } = docWithRows();
    addPolicyRelation(doc, {
      kind: PolicyRelationKind.enum.row,
      from: rows[0]!,
      to: rows[1]!,
      title: '참조',
    });
    const screen = await render(<Editor doc={doc} />);
    await screen.getByText('참조', { exact: true }).click();
    await expect
      .element(screen.getByTestId('canvas-edge-end').first())
      .toBeInTheDocument();

    const frame = screen.getByTestId('editor').element();
    const anchor = frame.querySelector('.react-flow__edgeupdater-target');
    if (!anchor) {
      throw new Error('끝점 손잡이가 없다');
    }
    await userEvent.dragAndDrop(
      page.elementLocator(anchor),
      screen.getByLabelText('3행 연결점', { exact: true }),
      { steps: DRAG_STEPS },
    );
    await vi.waitFor(() => expect(relationsOf(doc)[0]!.to.id).toBe(rows[2]));
    expect(relationsOf(doc)[0]!.from.id).toBe(rows[0]);

    const bend = screen.getByTestId('canvas-edge-bend');
    const at = bend.element().getBoundingClientRect();
    const box = frame.getBoundingClientRect();
    await userEvent.dragAndDrop(bend, screen.getByTestId('editor'), {
      targetPosition: {
        x: at.left - box.left + at.width / 2 + BEND_DRAG.x,
        y: at.top - box.top + at.height / 2 + BEND_DRAG.y,
      },
      steps: DRAG_STEPS,
    });
    await vi.waitFor(() =>
      expect(relationsOf(doc)[0]!.bend?.y).toBeGreaterThan(0),
    );

    await screen.getByText('참조', { exact: true }).click();
    await userEvent.keyboard('{Delete}');
    await vi.waitFor(() => expect(relationsOf(doc)).toHaveLength(0));
  });
});
