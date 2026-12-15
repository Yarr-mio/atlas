import {
  addPolicyRow,
  addPolicyTable,
  ensureSchemaVersion,
  selectPolicyRelations,
  selectPolicyTable,
} from '@polaris/doc-model';
import { PolicyRelationKind } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type Locator, page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { rowDropHandle } from '@/editors/policy/relations/lib/relation-connection';
import { renderCollabPolicy } from '@/editors/policy/testing/collab-policy-page';

const VIEWPORT = { width: 1440, height: 900 };
const DRAG_STEPS = 10;
/** 축소 배율 확인(결정 11): 이 배율 이하로 줄이되 단순 상자(LOD)보다는 크게 */
const SMALL_ZOOM_PERCENT = 60;
const ZOOM_PATTERN = /(\d+)%/;
const MAX_ZOOM_OUT_CLICKS = 10;
const NO_SHADOW = 'none';

interface Tables {
  from: { tableId: string; rows: string[] };
  to: { tableId: string; rows: string[] };
}

function rowsOf(doc: Y.Doc, tableId: string): string[] {
  return (selectPolicyTable(doc, tableId)?.rows ?? []).map((row) => row.id);
}

/** 위에 `회원`(행 둘), 아래에 `공고`(행 둘) */
function seedTables(doc: Y.Doc): Tables {
  ensureSchemaVersion(doc);
  const { tableId: from } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 0, y: 0 },
  });
  const { tableId: to } = addPolicyTable(doc, {
    title: '공고',
    at: { x: 0, y: 320 },
  });
  addPolicyRow(doc, from);
  addPolicyRow(doc, to);
  return {
    from: { tableId: from, rows: rowsOf(doc, from) },
    to: { tableId: to, rows: rowsOf(doc, to) },
  };
}

async function renderTables() {
  const { screen, doc, seeded } = await renderCollabPolicy(seedTables);
  const members = screen.getByRole('grid', { name: '회원 표' });
  const notices = screen.getByRole('grid', { name: '공고 표' });
  const start = members.getByLabelText('1행 연결점', { exact: true });
  await expect.element(start).toBeInTheDocument();
  await expect.element(notices).toBeVisible();
  return { screen, doc, tables: seeded, notices, start };
}

function dropZoneOf(grid: Locator, rowId: string): Element {
  const zone = grid
    .element()
    .querySelector(`[data-handleid="${rowDropHandle(rowId)}"]`);
  if (!zone) {
    throw new Error('행 놓는 자리가 없다');
  }
  return zone;
}

const zoomPercent = (output: Locator) =>
  Number(ZOOM_PATTERN.exec(output.element().textContent)?.[1]);

describe('정책 행 관계를 대상 행 전체에 놓기(POL-8 · 결정 11)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('행 연결점에서 끌어 다른 표 행의 칸 가운데에 놓으면 행 관계가 생기고 관계선 속성 패널이 열린다', async () => {
    const { screen, doc, tables, notices, start } = await renderTables();

    await userEvent.dragAndDrop(
      start,
      notices.getByRole('gridcell', { name: '2행 세부 항목' }),
      { steps: DRAG_STEPS, force: true },
    );

    await vi.waitFor(() => expect(selectPolicyRelations(doc)).toHaveLength(1));
    expect(selectPolicyRelations(doc)[0]).toMatchObject({
      kind: PolicyRelationKind.enum.row,
      from: { id: tables.from.rows[0], table: tables.from.tableId },
      to: { id: tables.to.rows[1], table: tables.to.tableId },
    });
    await expect.element(screen.getByText('관계선 속성')).toBeVisible();
    await expect
      .element(screen.getByRole('textbox', { name: '관계 이름' }))
      .toHaveFocus();
  });

  it('끄는 동안 놓을 행을 강조하고, 놓으면 그 행으로 잇는다', async () => {
    const { doc, tables, notices, start } = await renderTables();
    const cell = notices.getByRole('gridcell', { name: '1행 정책명' });

    await userEvent.hover(start);
    await userEvent.pointer([{ keys: '[MouseLeft>]' }]);
    await userEvent.hover(
      notices.getByRole('columnheader', { name: '정책명' }),
    );
    await userEvent.hover(cell, { force: true });
    const zone = dropZoneOf(notices, tables.to.rows[0]!);
    await expect.element(page.elementLocator(zone)).toHaveClass(/valid/);
    expect(getComputedStyle(zone).boxShadow).not.toBe(NO_SHADOW);
    expect(
      getComputedStyle(dropZoneOf(notices, tables.to.rows[1]!)).boxShadow,
    ).toBe(NO_SHADOW);

    await userEvent.pointer([{ keys: '[/MouseLeft]' }]);
    await vi.waitFor(() => expect(selectPolicyRelations(doc)).toHaveLength(1));
    expect(selectPolicyRelations(doc)[0]!.to.id).toBe(tables.to.rows[0]);
    expect(getComputedStyle(zone).boxShadow).toBe(NO_SHADOW);
  });

  it('60% 이하로 줄여도 대상 행 번호에 놓으면 잇는다', async () => {
    const { screen, doc, tables, notices, start } = await renderTables();
    const output = screen.getByRole('status', { name: '확대 비율' });
    const zoomOut = screen.getByRole('button', { name: '축소' });
    for (
      let clicks = 0;
      clicks < MAX_ZOOM_OUT_CLICKS && zoomPercent(output) > SMALL_ZOOM_PERCENT;
      clicks += 1
    ) {
      await zoomOut.click();
    }
    expect(zoomPercent(output)).toBeLessThanOrEqual(SMALL_ZOOM_PERCENT);

    await userEvent.dragAndDrop(
      start,
      notices.getByRole('rowheader', { name: '2행' }),
      { steps: DRAG_STEPS, force: true },
    );

    await vi.waitFor(() => expect(selectPolicyRelations(doc)).toHaveLength(1));
    expect(selectPolicyRelations(doc)[0]!.to.id).toBe(tables.to.rows[1]);
  });
});
