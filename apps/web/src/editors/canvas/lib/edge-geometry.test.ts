import { Position } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import {
  dragBend,
  EDGE_MIDDLE,
  edgeCurve,
  nearestAt,
  pointAt,
} from '@/editors/canvas/lib/edge-geometry';

const left = { point: { x: 0, y: 0 }, side: Position.Right };
const right = { point: { x: 400, y: 0 }, side: Position.Left };

describe('관계선 곡선', () => {
  it('곡선은 두 연결점에서 시작하고 끝난다', () => {
    const curve = edgeCurve(left, right);
    expect(pointAt(curve, 0)).toEqual(left.point);
    expect(pointAt(curve, 1)).toEqual(right.point);
  });

  it('bend만큼 곡선 가운데가 옮겨 간다(◆가 끈 곳을 따라온다)', () => {
    const straight = pointAt(edgeCurve(left, right), EDGE_MIDDLE);
    const bent = pointAt(edgeCurve(left, right, { x: 10, y: 60 }), EDGE_MIDDLE);
    expect(bent.x - straight.x).toBeCloseTo(10);
    expect(bent.y - straight.y).toBeCloseTo(60);
  });

  it('같은 쪽 연결점끼리(같은 표 두 행)는 바깥으로 휘어 고리가 된다', () => {
    const top = { point: { x: 300, y: 0 }, side: Position.Right };
    const bottom = { point: { x: 300, y: 80 }, side: Position.Right };
    expect(pointAt(edgeCurve(top, bottom), EDGE_MIDDLE).x).toBeGreaterThan(300);
  });

  it('가장 가까운 곡선 위 위치를 찾고, ◆ 끌기는 움직인 만큼 bend를 더한다', () => {
    const curve = edgeCurve(left, right);
    expect(nearestAt(curve, pointAt(curve, 0.25))).toBeCloseTo(0.25, 1);
    expect(
      dragBend({ x: 5, y: 5 }, { x: 100, y: 100 }, { x: 120, y: 90 }),
    ).toEqual({ x: 25, y: -5 });
  });
});
