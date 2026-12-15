import { describe, expect, it } from 'vitest';
import {
  LineEnd,
  moveEndpoint,
} from '@/editors/design-canvas/selection/lib/endpoint';
import { absoluteBoxes } from '@/editors/design-canvas/selection/lib/geometry';
import {
  MIN_SIZE,
  resizeBox,
  resizePreview,
} from '@/editors/design-canvas/selection/lib/resize';
import { viewOf } from '@/editors/design-canvas/selection/lib/test-nodes';

const BOX = { x: 100, y: 100, width: 200, height: 100 };
const PLAIN = { keepRatio: false, fromCenter: false };

describe('크기 바꾸기 (CV-13)', () => {
  it('변 · 모서리 손잡이는 반대쪽을 고정하고 끈 만큼 늘인다', () => {
    expect(resizeBox(BOX, 'e', { x: 50, y: 30 }, PLAIN)).toEqual({
      ...BOX,
      width: 250,
    });
    expect(resizeBox(BOX, 'nw', { x: 20, y: 10 }, PLAIN)).toEqual({
      x: 120,
      y: 110,
      width: 180,
      height: 90,
    });
  });

  it('Shift는 비율을 지키고, Alt는 가운데를 고정한다', () => {
    expect(
      resizeBox(BOX, 'se', { x: 100, y: 0 }, { ...PLAIN, keepRatio: true }),
    ).toEqual({
      ...BOX,
      width: 300,
      height: 150,
    });
    expect(
      resizeBox(BOX, 'e', { x: 100, y: 0 }, { ...PLAIN, keepRatio: true }),
    ).toEqual({
      x: 100,
      y: 75,
      width: 300,
      height: 150,
    });
    expect(
      resizeBox(BOX, 'e', { x: 20, y: 0 }, { ...PLAIN, fromCenter: true }),
    ).toEqual({
      x: 80,
      y: 100,
      width: 240,
      height: 100,
    });
  });

  it('뒤집지 않고 최소 크기에서 멈춘다', () => {
    expect(resizeBox(BOX, 'e', { x: -500, y: 0 }, PLAIN).width).toBe(MIN_SIZE);
  });

  it('여러 개는 묶음 상자 안 자리 · 크기를 같은 비율로, 선은 점도 같은 비율로 바꾼다(부모 기준)', () => {
    const nodes = [
      viewOf('F', 'frame', null, { x: 0, y: 0, width: 400, height: 400 }),
      viewOf('A', 'rectangle', 'F', { x: 100, y: 100, width: 100, height: 50 }),
      viewOf('L', 'line', 'F', {
        x: 200,
        y: 150,
        width: 100,
        height: 50,
        points: [
          { x: 0, y: 50 },
          { x: 100, y: 0 },
        ],
      }),
    ];
    const boxes = absoluteBoxes(nodes);
    const from = { x: 100, y: 100, width: 200, height: 100 };
    const to = { x: 100, y: 100, width: 400, height: 200 };
    const preview = resizePreview(nodes.slice(1), boxes, from, to);
    expect(preview.get('A')).toEqual({
      x: 100,
      y: 100,
      width: 200,
      height: 100,
    });
    expect(preview.get('L')).toEqual({
      x: 300,
      y: 200,
      width: 200,
      height: 100,
      points: [
        { x: 0, y: 100 },
        { x: 200, y: 0 },
      ],
    });
  });
});

describe('선 끝점 (CV-13)', () => {
  it('끝점 하나를 옮기면 두 점을 다시 감싼 상자(부모 기준)와 점이 된다', () => {
    const nodes = [
      viewOf('F', 'frame', null, { x: 50, y: 50, width: 400, height: 400 }),
      viewOf('L', 'arrow', 'F', {
        x: 10,
        y: 10,
        width: 100,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
        ],
      }),
    ];
    const patch = moveEndpoint(nodes[1]!, absoluteBoxes(nodes), LineEnd.End, {
      x: 60,
      y: 160,
    });
    expect(patch).toEqual({
      x: 10,
      y: 10,
      width: 0,
      height: 100,
      points: [
        { x: 0, y: 0 },
        { x: 0, y: 100 },
      ],
    });
  });
});
