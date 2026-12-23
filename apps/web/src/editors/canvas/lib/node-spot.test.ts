import { describe, expect, it } from 'vitest';
import type { CanvasBox } from '@/editors/canvas';
import { findNodeSpot, NODE_GAP } from '@/editors/canvas/lib/node-spot';

const SIZE = { width: 400, height: 200 };
const VISIBLE: CanvasBox = { x: 0, y: 0, width: 1200, height: 800 };
const FAR = 5000;

const crowds = (a: CanvasBox, b: CanvasBox) =>
  a.x < b.x + b.width + NODE_GAP &&
  b.x < a.x + a.width + NODE_GAP &&
  a.y < b.y + b.height + NODE_GAP &&
  b.y < a.y + a.height + NODE_GAP;

const inside = (outer: CanvasBox, inner: CanvasBox) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

describe('새 노드 자리', () => {
  it('노드가 없으면 보이는 영역 가운데', () => {
    expect(
      findNodeSpot({ occupied: [], visible: VISIBLE, size: SIZE }),
    ).toEqual({ x: 400, y: 300 });
  });

  it('보이는 영역 안, 다른 노드 바로 옆의 겹치지 않는 자리', () => {
    const occupied = [{ x: 0, y: 0, ...SIZE }];
    const at = findNodeSpot({ occupied, visible: VISIBLE, size: SIZE });
    const box = { ...at, ...SIZE };
    expect(inside(VISIBLE, box)).toBe(true);
    expect(crowds(box, occupied[0] ?? box)).toBe(false);
    expect([at.x, at.y]).toContain(SIZE.width + NODE_GAP);
  });

  it('보이는 영역이 노드로 가득하면 화면 밖 가까운 빈 자리', () => {
    const occupied = [{ x: 0, y: 0, width: 1200, height: 800 }];
    const at = findNodeSpot({ occupied, visible: VISIBLE, size: SIZE });
    const box = { ...at, ...SIZE };
    expect(occupied.some((other) => crowds(box, other))).toBe(false);
    expect(inside(VISIBLE, box)).toBe(false);
  });

  it('화면이 노드들에서 멀리 있으면 보이는 영역 가운데', () => {
    const visible = { ...VISIBLE, x: FAR, y: FAR };
    const occupied = [{ x: 0, y: 0, ...SIZE }];
    const at = findNodeSpot({ occupied, visible, size: SIZE });
    expect(inside(visible, { ...at, ...SIZE })).toBe(true);
  });
});
