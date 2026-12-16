import { describe, expect, it } from 'vitest';
import { placeMenu } from '@/editors/design-canvas/commands/lib/menu-place';

const VIEW = { width: 1440, height: 900 };
const MENU = { width: 240, height: 720 };
const MARGIN = 8;

describe('placeMenu', () => {
  it('아래 · 오른쪽 공간이 넉넉하면 누른 점에서 연다', () => {
    expect(placeMenu({ x: 100, y: 120 }, MENU, VIEW, MARGIN)).toEqual({
      left: 100,
      top: 120,
      maxHeight: 720,
    });
  });

  it('아래 공간이 모자라고 위가 넉넉하면 위로 뒤집는다', () => {
    expect(placeMenu({ x: 100, y: 789 }, MENU, VIEW, MARGIN)).toEqual({
      left: 100,
      top: 69,
      maxHeight: 720,
    });
  });

  it('위아래 모두 모자라면 창 아래 여백에 맞춰 위로 민다', () => {
    expect(placeMenu({ x: 100, y: 400 }, MENU, VIEW, MARGIN)).toEqual({
      left: 100,
      top: 172,
      maxHeight: 720,
    });
  });

  it('창보다 크면 창 높이(여백 뺀 값)로 줄여 위 여백에서 연다', () => {
    expect(
      placeMenu({ x: 100, y: 500 }, MENU, { width: 1440, height: 600 }, MARGIN),
    ).toEqual({ left: 100, top: 8, maxHeight: 584 });
  });

  it('오른쪽 공간이 모자라면 왼쪽으로 뒤집는다', () => {
    expect(placeMenu({ x: 1300, y: 120 }, MENU, VIEW, MARGIN).left).toBe(1060);
  });
});
