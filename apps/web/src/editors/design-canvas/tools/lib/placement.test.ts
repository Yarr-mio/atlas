import { type ScreenNodeView } from '@polaris/doc-model';
import type { ScreenNodeType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  FRAME_GAP,
  frameAt,
  freeFrameSpot,
  inParent,
} from '@/editors/design-canvas/tools/lib/placement';

function node(
  id: string,
  type: ScreenNodeType,
  parent: string | null,
  rect: { x: number; y: number; width: number; height: number },
): ScreenNodeView {
  return {
    id,
    type,
    name: id,
    parent,
    depth: 0,
    index: 0,
    siblingCount: 1,
    design: {},
    ...rect,
  };
}

/** 프레임 A(0,0 400×800) > 프레임 B(300,100 200×200, A 밖으로 넘침) · 그룹 G, 프레임 C(500,0) */
const NODES = [
  node('A', 'frame', null, { x: 0, y: 0, width: 400, height: 800 }),
  node('B', 'frame', 'A', { x: 300, y: 100, width: 200, height: 200 }),
  node('G', 'group', 'A', { x: 0, y: 500, width: 100, height: 100 }),
  node('C', 'frame', null, { x: 500, y: 0, width: 360, height: 800 }),
];

describe('그릴 자리', () => {
  it('누른 자리의 가장 안쪽 프레임이 부모다. 프레임 밖이면 최상위', () => {
    expect(frameAt(NODES, { x: 10, y: 10 })).toEqual({
      parent: 'A',
      origin: { x: 0, y: 0 },
    });
    expect(frameAt(NODES, { x: 350, y: 150 })).toEqual({
      parent: 'B',
      origin: { x: 300, y: 100 },
    });
    expect(frameAt(NODES, { x: 50, y: 550 }).parent).toBe('A');
    expect(frameAt(NODES, { x: 450, y: 900 }).parent).toBeNull();
  });

  it('바깥 프레임에 잘려 안 보이는 곳은 안쪽 프레임이 아니다', () => {
    expect(frameAt(NODES, { x: 450, y: 150 }).parent).toBeNull();
    expect(frameAt(NODES, { x: 520, y: 10 }).parent).toBe('C');
  });

  it('부모 기준 상자로 옮긴다', () => {
    expect(
      inParent(
        { x: 350, y: 150, width: 10, height: 10 },
        { parent: 'B', origin: { x: 300, y: 100 } },
      ),
    ).toEqual({ x: 50, y: 50, width: 10, height: 10 });
  });

  it('배율로 생긴 긴 소수는 소수 둘째 자리로 쓴다', () => {
    expect(
      inParent(
        {
          x: 350.123456,
          y: 150.987654,
          width: 58.50003610099467,
          height: 72.00000734257,
        },
        { parent: 'B', origin: { x: 300, y: 100 } },
      ),
    ).toEqual({ x: 50.12, y: 50.99, width: 58.5, height: 72 });
  });

  it('새 프레임은 최상위 내용 오른쪽 끝 + 간격, 위쪽 맞춤. 비었으면 원점', () => {
    expect(freeFrameSpot(NODES)).toEqual({ x: 860 + FRAME_GAP, y: 0 });
    expect(freeFrameSpot([])).toEqual({ x: 0, y: 0 });
  });
});
