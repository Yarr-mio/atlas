import {
  addScreenNode,
  DocShare,
  type ScreenNodeView,
  selectScreenNodes,
} from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  clickOnCanvas,
  dragOnCanvas,
  flowNode,
  pointIn,
  visiblePointIn,
  waitForNode,
  zoomOf,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { CLICK_SHAPE_SIZE } from '@/editors/design-canvas/tools/lib/draw-geometry';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { HALF } from '@/shared/geometry';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 1000 };
const FRAME = { x: 0, y: 0, width: 390, height: 600 };
/** 끄는 거리(화면 px) */
const DRAG = { x: 120, y: 80 };
/** 배율 때문에 생기는 반올림 오차(캔버스 px) */
const TOLERANCE = 4;
/** 문서 · 패널 숫자 정밀도(소수 둘째 자리) */
const PRECISION = 100;
const atMostTwoDecimals = (value: number) =>
  Math.round(value * PRECISION) / PRECISION === value;

function seedFrame(doc: Y.Doc): string {
  return addScreenNode(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME,
    name: '공고 목록',
  })!;
}

const nodesOf = (doc: Y.Doc) => selectScreenNodes(doc);

/** 가장 최근에 만든 노드(이 문서에서 넣은 순서). 레이어 순서는 프레임 자식이 뒤 최상위보다 앞이라 배열 끝이 아니다 */
function newest(doc: Y.Doc): ScreenNodeView | undefined {
  const items = doc.getMap(DocShare.Items);
  return nodesOf(doc)
    .map((node) => ({ node, order: [...items.keys()].indexOf(node.id) }))
    .sort((a, b) => a.order - b.order)
    .at(-1)?.node;
}

async function open() {
  const { screen, docs, seeded } = await renderCollabDesignCanvas(seedFrame);
  const scope = screen.getByTestId('a');
  await waitForNode(scope.element(), seeded);
  const toolbar = scope.getByRole('toolbar', { name: '디자인 도구' });
  return {
    doc: docs[0]!,
    frame: seeded,
    scope,
    toolbar,
    overlay: scope.getByTestId('draw-overlay'),
  };
}

describe('디자인 캔버스 그리기 (W06-02 · CV-1)', () => {
  useViewport(VIEWPORT);

  it('도형 도구로 프레임 안을 끌면 그 크기로 프레임 자식이 되고, 선택 도구로 돌아가 새 요소가 골라진다', async () => {
    const { doc, frame, scope, toolbar, overlay } = await open();
    await toolbar.getByRole('button', { name: '도형' }).click();
    await page.getByRole('menuitemradio', { name: /^사각형/ }).click();
    const frameBox = flowNode(scope.element(), frame);
    const from = pointIn(frameBox, 0.2, 0.2);
    /** 그린 뒤에는 새 요소를 보여 주려 화면이 옮겨지며 배율이 잠깐 바뀌므로 끌기 전에 읽는다 */
    const zoom = zoomOf(scope.element());
    await dragOnCanvas(overlay, from, {
      x: from.x + DRAG.x,
      y: from.y + DRAG.y,
    });

    await vi.waitFor(() => expect(newest(doc)?.type).toBe('rectangle'));
    const drawn = newest(doc)!;
    expect(drawn.parent).toBe(frame);
    expect(Math.abs(drawn.width - DRAG.x / zoom)).toBeLessThan(TOLERANCE);
    expect(Math.abs(drawn.height - DRAG.y / zoom)).toBeLessThan(TOLERANCE);
    for (const value of [drawn.x, drawn.y, drawn.width, drawn.height]) {
      expect(atMostTwoDecimals(value)).toBe(true);
    }
    await expect
      .element(scope.getByRole('textbox', { name: '너비' }))
      .toHaveValue(String(drawn.width));
    await expect
      .element(toolbar.getByRole('button', { name: '선택' }))
      .toHaveAttribute('aria-pressed', 'true');
    expect(overlay.query()).toBeNull();
    await vi.waitFor(() =>
      expect(flowNode(scope.element(), drawn.id).classList).toContain(
        'selected',
      ),
    );
  });

  it('누르면 기본 크기, 프레임 밖은 최상위. ⌘Z 한 번에 그린 요소 하나만 되돌린다', async () => {
    const { doc, frame, scope, overlay } = await open();
    await userEvent.keyboard('o');
    const frameBox = flowNode(scope.element(), frame).getBoundingClientRect();
    await clickOnCanvas(overlay, {
      x: frameBox.right + 60,
      y: frameBox.top + 20,
    });
    await vi.waitFor(() => expect(newest(doc)?.type).toBe('ellipse'));
    expect(newest(doc)).toMatchObject({
      parent: null,
      width: CLICK_SHAPE_SIZE,
      height: CLICK_SHAPE_SIZE,
    });

    await userEvent.keyboard('d');
    await waitForNode(scope.element(), frame);
    await expect.element(overlay).toBeVisible();
    await clickOnCanvas(
      overlay,
      visiblePointIn(flowNode(scope.element(), frame), overlay.element()),
    );
    await vi.waitFor(() => expect(newest(doc)?.type).toBe('diamond'));
    expect(newest(doc)?.parent).toBe(frame);

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(nodesOf(doc).map((n) => n.type)).toEqual(['frame', 'ellipse']),
    );
  });

  it('직선 · 화살표는 두 점, 자유선은 따라 그린 경로로 노드가 된다', async () => {
    const { doc, frame, scope, overlay } = await open();
    /** 새 요소를 고르면 오른쪽 패널이 열려 화면이 옮겨지므로 매번 자리 잡은 뒤 잰다 */
    const start = async () => {
      await waitForNode(scope.element(), frame);
      const center = visiblePointIn(
        flowNode(scope.element(), frame),
        scope.element().querySelector('.react-flow')!,
      );
      return { x: center.x - DRAG.x / HALF, y: center.y };
    };
    let from = await start();

    await userEvent.keyboard('l');
    await dragOnCanvas(overlay, from, {
      x: from.x + DRAG.x,
      y: from.y - DRAG.y,
    });
    await vi.waitFor(() => expect(newest(doc)?.type).toBe('line'));
    const line = newest(doc)!;
    expect(line.parent).toBe(frame);
    expect(line.points).toHaveLength(2);
    expect(line.points?.[0]?.x).toBe(0);
    expect(line.points?.[0]?.y).toBeCloseTo(line.height, 0);

    await userEvent.keyboard('{Shift>}L{/Shift}');
    from = await start();
    await dragOnCanvas(overlay, from, {
      x: from.x + DRAG.x,
      y: from.y + DRAG.y,
    });
    await vi.waitFor(() => expect(newest(doc)?.type).toBe('arrow'));
    expect(newest(doc)?.parent).toBe(frame);

    await userEvent.keyboard('p');
    from = await start();
    await dragOnCanvas(overlay, from, {
      x: from.x + DRAG.x,
      y: from.y + DRAG.y,
    });
    await vi.waitFor(() => expect(newest(doc)?.type).toBe('freehand'));
    expect(newest(doc)?.points?.length).toBeGreaterThan(2);
    expect(newest(doc)?.parent).toBe(frame);
    expect(scope.element().querySelectorAll('.react-flow__edge')).toHaveLength(
      0,
    );
  });

  it('단축키로 도구를 바꾸고, Esc로 취소하고, Space를 누르는 동안은 손이다', async () => {
    const { scope, toolbar, overlay } = await open();
    const pressed = (name: string) =>
      expect
        .element(toolbar.getByRole('button', { name }))
        .toHaveAttribute('aria-pressed', 'true');

    await userEvent.keyboard('r');
    await pressed('도형');
    await expect.element(overlay).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await pressed('선택');
    expect(overlay.query()).toBeNull();

    await userEvent.keyboard('h');
    await pressed('손');
    await userEvent.keyboard('p');
    await pressed('자유선');
    await userEvent.keyboard('[Space>]');
    await pressed('손');
    expect(overlay.query()).toBeNull();
    await userEvent.keyboard('[/Space]');
    await pressed('자유선');
    await userEvent.keyboard('t');
    await pressed('텍스트');
    await userEvent.keyboard('v');
    await pressed('선택');

    await userEvent.keyboard('n');
    await pressed('번호 핀');
    await expect.element(scope.getByTestId('pin-tool-overlay')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await pressed('선택');

    await userEvent.keyboard('c');
    await pressed('댓글');
    await userEvent.keyboard('{Escape}');
    await pressed('선택');
  });
});
