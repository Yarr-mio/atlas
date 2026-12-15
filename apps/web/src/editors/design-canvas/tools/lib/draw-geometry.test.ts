import { describe, expect, it } from 'vitest';
import {
  CLICK_LINE_LENGTH,
  CLICK_SHAPE_SIZE,
  clickShape,
  freehandStroke,
  lineStroke,
  rectBetween,
} from '@/editors/design-canvas/tools/lib/draw-geometry';

describe('그리기 모양', () => {
  it('어느 쪽으로 끌어도 두 점을 꼭짓점으로 하는 상자다', () => {
    expect(rectBetween({ x: 50, y: 40 }, { x: 10, y: 100 })).toEqual({
      x: 10,
      y: 40,
      width: 40,
      height: 60,
    });
  });

  it('누르기로 만든 도형은 누른 자리가 왼쪽 위인 기본 크기다', () => {
    expect(clickShape({ x: 5, y: 6 })).toEqual({
      x: 5,
      y: 6,
      width: CLICK_SHAPE_SIZE,
      height: CLICK_SHAPE_SIZE,
    });
  });

  it('직선은 두 점을 감싼 상자와 상자 기준 두 점, 누르기면 오른쪽으로 기본 길이', () => {
    expect(lineStroke({ x: 100, y: 50 }, { x: 40, y: 90 })).toEqual({
      rect: { x: 40, y: 50, width: 60, height: 40 },
      points: [
        { x: 60, y: 0 },
        { x: 0, y: 40 },
      ],
    });
    expect(lineStroke({ x: 0, y: 0 }, null).rect).toEqual({
      x: 0,
      y: 0,
      width: CLICK_LINE_LENGTH,
      height: 0,
    });
  });

  it('자유선은 지난 경로(너무 가까운 점은 버림), 점이 하나면 그리지 않는다', () => {
    const stroke = freehandStroke([
      { x: 10, y: 10 },
      { x: 10.5, y: 10 },
      { x: 20, y: 0 },
      { x: 30, y: 25 },
    ]);
    expect(stroke?.points).toEqual([
      { x: 0, y: 10 },
      { x: 10, y: 0 },
      { x: 20, y: 25 },
    ]);
    expect(stroke?.rect).toEqual({ x: 10, y: 0, width: 20, height: 25 });
    expect(
      freehandStroke([
        { x: 1, y: 1 },
        { x: 1, y: 1 },
      ]),
    ).toBeNull();
  });
});
