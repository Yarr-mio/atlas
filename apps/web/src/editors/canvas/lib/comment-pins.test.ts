import { describe, expect, it } from 'vitest';
import {
  pinPoint,
  pinRatio,
  placedPins,
  topBoxAt,
} from '@/editors/canvas/lib/comment-pins';

const BOX = { x: 100, y: 50, width: 200, height: 100 };
const LIVE = 'live';

describe('핀 위치 (CM-1b)', () => {
  it('요소 안 상대 위치 ↔ 점', () => {
    expect(pinPoint(BOX, { x: 0.25, y: 0.5 })).toEqual({ x: 150, y: 100 });
    expect(pinRatio(BOX, { x: 150, y: 100 })).toEqual({ x: 0.25, y: 0.5 });
  });

  it('요소를 옮기거나 키우면 핀이 같은 상대 자리를 따라간다', () => {
    const ratio = pinRatio(BOX, { x: 250, y: 75 });
    const moved = { ...BOX, x: 400, y: 300 };
    const resized = { ...BOX, width: 400, height: 200 };
    expect(pinPoint(moved, ratio)).toEqual({ x: 550, y: 325 });
    expect(pinPoint(resized, ratio)).toEqual({ x: 400, y: 100 });
  });

  it('상자 밖 점은 가장자리로 모은다', () => {
    expect(pinRatio(BOX, { x: 0, y: 1000 })).toEqual({ x: 0, y: 1 });
  });

  it('지운 요소(상자 없음)의 핀은 숨긴다', () => {
    const pins = [
      { itemKey: LIVE, x: 0, y: 0 },
      { itemKey: 'gone', x: 1, y: 1 },
    ];
    const placed = placedPins(pins, (key) => (key === LIVE ? BOX : null));
    expect(placed.map(({ pin }) => pin.itemKey)).toEqual([LIVE]);
    expect(placed[0]?.point).toEqual({ x: 100, y: 50 });
  });

  it('점이 든 맨 위 상자를 고른다', () => {
    const inner = { x: 120, y: 60, width: 20, height: 20 };
    expect(topBoxAt([BOX, inner], { x: 125, y: 65 })).toBe(inner);
    expect(topBoxAt([BOX, inner], { x: 290, y: 140 })).toBe(BOX);
    expect(topBoxAt([BOX], { x: 0, y: 0 })).toBeNull();
  });
});
