import { describe, expect, it } from 'vitest';
import {
  type CanvasBox,
  type CanvasViewport,
  VIEW_MARGIN,
} from '@/editors/canvas';
import {
  type LinkRowLayout,
  linkRowViewport,
  tableCornerViewport,
} from '@/editors/policy/lib/link-row-view';

/** 1280 창에서 연결 패널(360)이 열린 캔버스 */
const SIZE = { width: 664, height: 671 };
const CARD: CanvasBox = { x: 0, y: 0, width: 894, height: 182 };
const FIRST_ROW: CanvasBox = { x: 0, y: 67, width: 64, height: 41 };
const BAR: CanvasBox = { x: 0, y: -46, width: 250, height: 38 };
/** 표 왼쪽이 캔버스 밖으로 나간 화면 */
const CUT: CanvasViewport = { x: -115, y: 224, zoom: 1 };
const FAR_ROW_Y = 2000;
const HALF_ZOOM = 0.5;
const LOD_VIEW: CanvasViewport = { x: 0, y: 0, zoom: 0.05 };
const FAR_CORNER = { x: 9000, y: 7000 };

const onScreen = (box: CanvasBox, viewport: CanvasViewport) => ({
  left: box.x * viewport.zoom + viewport.x,
  top: box.y * viewport.zoom + viewport.y,
  right: (box.x + box.width) * viewport.zoom + viewport.x,
  bottom: (box.y + box.height) * viewport.zoom + viewport.y,
});

function expectInside(box: CanvasBox, viewport: CanvasViewport) {
  const shown = onScreen(box, viewport);
  expect(shown.left).toBeGreaterThanOrEqual(VIEW_MARGIN.x);
  expect(shown.top).toBeGreaterThanOrEqual(VIEW_MARGIN.top);
  expect(shown.right).toBeLessThanOrEqual(SIZE.width - VIEW_MARGIN.x);
  expect(shown.bottom).toBeLessThanOrEqual(SIZE.height - VIEW_MARGIN.bottom);
}

const layout = (
  row: CanvasBox,
  bar: CanvasBox | null = null,
): LinkRowLayout => ({
  card: { ...CARD, height: Math.max(CARD.height, row.y + row.height) },
  row,
  bar,
});

describe('linkRowViewport (결정 5 · POL-12)', () => {
  it('`#` 칸이 이미 보이면 옮기지 않는다', () => {
    const shown = { ...CUT, x: VIEW_MARGIN.x };
    expect(linkRowViewport(layout(FIRST_ROW), shown, SIZE)).toBeNull();
  });

  it('표 왼쪽이 밖이면 표 왼쪽을 여백에 맞추고 배율은 그대로 둔다', () => {
    const next = linkRowViewport(layout(FIRST_ROW), CUT, SIZE);
    expect(next).not.toBeNull();
    if (next) {
      expect(next.zoom).toBe(CUT.zoom);
      expect(onScreen(CARD, next).left).toBe(VIEW_MARGIN.x);
      expectInside(FIRST_ROW, next);
    }
  });

  it('선택 막대가 떠 있으면 막대 · 표 머리 · 그 행이 함께 보인다', () => {
    const next = linkRowViewport(layout(FIRST_ROW, BAR), CUT, SIZE);
    expect(next).not.toBeNull();
    if (next) {
      expectInside(FIRST_ROW, next);
      expect(onScreen(BAR, next).top).toBeGreaterThanOrEqual(VIEW_MARGIN.top);
    }
  });

  it('표 머리에서 먼 행도 보이는 영역 안에 들어온다', () => {
    const far = { ...FIRST_ROW, y: FAR_ROW_Y };
    const next = linkRowViewport(layout(far), CUT, SIZE);
    expect(next).not.toBeNull();
    if (next) {
      expectInside(far, next);
    }
  });

  it('축소한 화면에서도 배율을 바꾸지 않고 그 행을 보인다', () => {
    const zoomed = { ...CUT, zoom: HALF_ZOOM, x: -SIZE.width };
    const next = linkRowViewport(layout(FIRST_ROW), zoomed, SIZE);
    expect(next?.zoom).toBe(HALF_ZOOM);
    if (next) {
      expectInside(FIRST_ROW, next);
    }
  });
});

describe('tableCornerViewport (결정 5 · TR-2)', () => {
  it('축소 배율이면 100%로 키워 표 왼쪽 위를 위 · 왼쪽 여백에 둔다', () => {
    const next = tableCornerViewport(FAR_CORNER, LOD_VIEW);
    expect(next.zoom).toBe(1);
    expect(FAR_CORNER.x * next.zoom + next.x).toBe(VIEW_MARGIN.x);
    expect(FAR_CORNER.y * next.zoom + next.y).toBe(VIEW_MARGIN.top);
  });

  it('읽히는 배율이면 배율은 그대로 두고 표로만 간다', () => {
    const next = tableCornerViewport(FAR_CORNER, { ...CUT, zoom: HALF_ZOOM });
    expect(next.zoom).toBe(HALF_ZOOM);
    expect(FAR_CORNER.x * next.zoom + next.x).toBe(VIEW_MARGIN.x);
  });
});
