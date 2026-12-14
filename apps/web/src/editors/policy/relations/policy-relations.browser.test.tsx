import {
  addPolicyRelation,
  addPolicyRow,
  addPolicyTable,
  ensureSchemaVersion,
  selectPolicyRelations,
  selectPolicyTable,
} from '@polaris/doc-model';
import { PolicyRelationKind } from '@polaris/schema';
import { useRef, useState } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { PolicyEditor } from '@/editors/policy';
import { RightPanelSlotProvider } from '@/shared/right-panel';
import { useDocUndo } from '@/shared/undo';

const VIEWPORT = { width: 1440, height: 900 };
const BOX = { width: 1400, height: 760 };
const PANEL_WIDTH = 360;
const DRAG_STEPS = 10;
const BEND_DRAG = { x: 0, y: 60 };
const undoKeys = '{Control>}z{/Control}';

/** 문서 화면처럼 오른쪽 패널 자리를 둔다(DocumentLayout) */
function Editor({ doc }: { doc: Y.Doc }) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <div ref={scope} data-testid="editor" style={{ ...BOX, display: 'flex' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <RightPanelSlotProvider value={slot}>
          <PolicyEditor doc={doc} undoOrigin={undoOrigin} />
        </RightPanelSlotProvider>
      </div>
      <div ref={setSlot} style={{ width: PANEL_WIDTH }} />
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
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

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
    await userEvent.keyboard(undoKeys);
    await vi.waitFor(() => expect(relationsOf(doc)).toHaveLength(1));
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
