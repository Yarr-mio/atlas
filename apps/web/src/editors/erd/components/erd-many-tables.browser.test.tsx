import {
  addErdColumn,
  addErdRelation,
  addErdTable,
  selectCanvasNodes,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { renderErd } from '@/editors/erd/testing/erd-editor-fixture';
import { idOf, newErdDoc } from '@/editors/erd/testing/erd-seed';
import { useViewport } from '@/shared/testing/viewport';

const TABLES = 50;
const COLUMNS = 8;
const PER_ROW = 10;
/** 한 화면에 많이 들어오는 촘촘한 간격 */
const STEP = { x: 300, y: 400 };
const DRAG_STEPS = 60;
/** 한 화면에 그려져야 할 카드 수 · 잰 프레임 수의 아래쪽 */
const MANY_CARDS = 20;
const MIN_FRAMES = 10;
/** 중앙값이 이보다 길면 끌기가 끊겨 보인다. 60Hz 한 프레임(17ms)의 세 배로, 느린 CI의 여유를 둔다 */
const SMOOTH_FRAME_MS = 50;

/** 테이블마다 컬럼 여덟, 앞 테이블을 가리키는 관계 하나 */
function seedMany(doc: Y.Doc) {
  let previous: string | null = null;
  doc.transact(() => {
    for (let index = 0; index < TABLES; index += 1) {
      const at = {
        x: (index % PER_ROW) * STEP.x,
        y: Math.floor(index / PER_ROW) * STEP.y,
      };
      const parent = idOf(addErdTable(doc, { name: `table_${index}` }, at));
      const columns = Array.from({ length: COLUMNS }, (_, order) =>
        idOf(addErdColumn(doc, { parent, name: `column_${order}` })),
      );
      if (previous !== null) {
        idOf(addErdRelation(doc, { from: previous, to: columns[1]! }));
      }
      previous = columns[0]!;
    }
  });
}

/** work가 도는 동안의 프레임 간격(ms)을 짧은 것부터 */
async function frameGaps(work: () => Promise<void>): Promise<number[]> {
  const gaps: number[] = [];
  let before = performance.now();
  let handle: number;
  const tick = (now: number) => {
    gaps.push(now - before);
    before = now;
    handle = requestAnimationFrame(tick);
  };
  handle = requestAnimationFrame(tick);
  await work();
  cancelAnimationFrame(handle);
  return gaps.sort((a, b) => a - b);
}

describe('테이블이 많은 ERD', () => {
  useViewport({ width: 1280, height: 800 });

  it('테이블 50개에서도 끌기가 끊기지 않는다', async () => {
    const doc = newErdDoc();
    seedMany(doc);
    const screen = await renderErd(doc);
    await expect.element(screen.getByText('테이블 50 · 관계 49')).toBeVisible();
    // 내용을 그리는 가장 작은 배율까지 키운다: 카드가 가장 많이 그려지는 무거운 화면
    const cards = screen.getByTestId('erd-table');
    const zoomIn = screen.getByRole('button', { name: '확대', exact: true });
    await screen.getByRole('button', { name: '맞춤' }).click();
    await expect.element(cards.first()).not.toBeInTheDocument();
    while (cards.elements().length === 0) {
      await zoomIn.click();
    }
    expect(cards.elements().length).toBeGreaterThan(MANY_CARDS);

    const before = selectCanvasNodes(doc);
    const gaps = await frameGaps(() =>
      userEvent.dragAndDrop(
        screen.getByText('table_24', { exact: true }),
        screen.getByText('table_26', { exact: true }),
        { steps: DRAG_STEPS },
      ),
    );
    expect(selectCanvasNodes(doc)).not.toEqual(before);
    const median = gaps[Math.floor(gaps.length / 2)]!;
    expect(gaps.length).toBeGreaterThan(MIN_FRAMES);
    expect(median).toBeLessThan(SMOOTH_FRAME_MS);
  });
});
