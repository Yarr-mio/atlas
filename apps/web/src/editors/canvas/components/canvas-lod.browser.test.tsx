import { insertItem, setCanvasRect } from '@polaris/doc-model';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import {
  Canvas,
  type CanvasEdgeView,
  CanvasHandle,
  CanvasHandleSide,
  LOD_ZOOM,
} from '@/editors/canvas';

const VIEWPORT = { width: 1024, height: 900 };
const BOX = { width: 800, height: 400 };
const PERCENT = 100;
/** 전체 보기가 처음부터 LOD 배율 아래가 되게 아주 멀리 둔다 */
const VERY_FAR = { x: 6000, y: 3000 };

function renderCard(id: string) {
  return (
    <div className="w-60 rounded-card border border-border bg-surface p-2">
      카드
      <CanvasHandle
        id={`${id}-row`}
        side={CanvasHandleSide.Right}
        label="연결점"
      />
    </div>
  );
}

function place(doc: Y.Doc, id: string, at: { x: number; y: number }): void {
  doc.transact(() => {
    insertItem(doc, { id, fields: {} });
    setCanvasRect(doc, id, at);
  });
}

describe('공통 캔버스 LOD 선', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('처음부터 축소 배율로 열어 크게 그린 적 없는 카드도 선을 긋는다', async () => {
    const doc = new Y.Doc();
    const [first, second] = [crypto.randomUUID(), crypto.randomUUID()];
    place(doc, first, { x: 0, y: 0 });
    place(doc, second, VERY_FAR);
    const edges: CanvasEdgeView[] = [
      {
        id: crypto.randomUUID(),
        source: first,
        sourceHandle: `${first}-row`,
        target: second,
        targetHandle: `${second}-row`,
      },
    ];
    const screen = await render(
      <div data-testid="f" style={BOX}>
        <Canvas doc={doc} renderNode={renderCard} edges={edges} />
      </div>,
    );
    const frame = screen.getByTestId('f');
    await expect
      .element(frame.getByTestId('canvas-simple-node').first())
      .toBeVisible();
    const zoom = Number.parseInt(
      frame.element().querySelector('output[aria-label="확대 비율"]')
        ?.textContent ?? '',
      10,
    );
    expect(zoom).toBeLessThan(LOD_ZOOM * PERCENT);
    expect(frame.getByTestId('canvas-node').elements()).toHaveLength(0);
    await vi.waitFor(() =>
      expect(
        frame
          .element()
          .querySelector('.react-flow__edge-path')
          ?.getAttribute('d'),
      ).toMatch(/^M /),
    );
  });
});
