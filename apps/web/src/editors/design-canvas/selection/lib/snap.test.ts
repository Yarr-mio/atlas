import { describe, expect, it } from 'vitest';
import { absoluteBoxes } from '@/editors/design-canvas/selection/lib/geometry';
import {
  GuideAxis,
  snapMove,
  snapResize,
  snapTargets,
} from '@/editors/design-canvas/selection/lib/snap';
import { NODES } from '@/editors/design-canvas/selection/lib/test-nodes';

const TARGET = { x: 0, y: 100, width: 100, height: 50 };
const THRESHOLD = 5;

describe('정렬 가이드 · 자동 맞춤 (CV-12)', () => {
  it('가장 가까운 가장자리에 붙고, 두 상자를 덮는 가이드 선을 낸다', () => {
    const result = snapMove(
      { x: 103, y: 0, width: 50, height: 20 },
      [TARGET],
      THRESHOLD,
    );
    expect(result.offset).toEqual({ x: -3, y: 0 });
    expect(result.guides).toEqual([
      { axis: GuideAxis.X, at: 100, from: 0, to: 150 },
    ]);
  });

  it('가운데끼리도 붙고, 거리 밖이거나 묶인 축은 붙지 않는다', () => {
    const centered = snapMove(
      { x: 26, y: 300, width: 50, height: 20 },
      [TARGET],
      THRESHOLD,
    );
    expect(centered.offset).toEqual({ x: -1, y: 0 });
    expect(centered.guides[0]).toMatchObject({ axis: GuideAxis.X, at: 50 });
    expect(
      snapMove({ x: 110, y: 0, width: 50, height: 20 }, [TARGET], THRESHOLD)
        .guides,
    ).toEqual([]);
    expect(
      snapMove({ x: 103, y: 0, width: 50, height: 20 }, [TARGET], THRESHOLD, {
        x: false,
        y: true,
      }).offset,
    ).toEqual({ x: 0, y: 0 });
  });

  it('크기 바꾸기는 손잡이가 움직이는 변만 붙인다', () => {
    const east = snapResize(
      { x: 200, y: 0, width: 98, height: 20 },
      'e',
      [{ ...TARGET, x: 300 }],
      THRESHOLD,
    );
    expect(east.box).toEqual({ x: 200, y: 0, width: 100, height: 20 });
    const west = snapResize(
      { x: 102, y: 0, width: 50, height: 20 },
      'w',
      [TARGET],
      THRESHOLD,
    );
    expect(west.box).toEqual({ x: 100, y: 0, width: 52, height: 20 });
    expect(west.guides[0]).toMatchObject({ axis: GuideAxis.X, at: 100 });
  });

  it('붙을 대상은 같은 부모의 다른 노드와 부모 프레임', () => {
    const boxes = absoluteBoxes(NODES);
    const text = new Map(NODES.map((node) => [node.id, node])).get('T')!;
    expect(snapTargets(NODES, boxes, [text])).toEqual([
      boxes.get('G'),
      boxes.get('F'),
    ]);
  });
});
