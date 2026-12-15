import { describe, expect, it } from 'vitest';
import {
  absoluteBoxes,
  topSelected,
  unionBox,
} from '@/editors/design-canvas/selection/lib/geometry';
import { marqueeTargets } from '@/editors/design-canvas/selection/lib/marquee';
import {
  lockAxis,
  movePreview,
  nudgeOf,
} from '@/editors/design-canvas/selection/lib/move';
import {
  isScreenBackground,
  selectableOf,
  toggled,
} from '@/editors/design-canvas/selection/lib/pick';
import { applyPreview } from '@/editors/design-canvas/selection/lib/preview';
import { reparentsAfterMove } from '@/editors/design-canvas/selection/lib/reparent';
import { NODES } from '@/editors/design-canvas/selection/lib/test-nodes';

const byId = new Map(NODES.map((node) => [node.id, node]));
const boxes = absoluteBoxes(NODES);

describe('고르기 규칙', () => {
  it('캔버스 기준 상자는 부모 위치를 더한다', () => {
    expect(boxes.get('R')).toEqual({ x: 130, y: 130, width: 50, height: 50 });
    expect(unionBox([boxes.get('R')!, boxes.get('M')!])).toEqual({
      x: 130,
      y: 100,
      width: 570,
      height: 80,
    });
  });

  it('그룹 안 요소를 누르면 그룹을 고르고, 자식 있는 화면 프레임 배경만 빈 곳이다', () => {
    expect(selectableOf(byId, 'R')).toBe('G');
    expect(selectableOf(byId, 'T')).toBe('T');
    expect(isScreenBackground(NODES, byId.get('F')!)).toBe(true);
    expect(isScreenBackground(NODES, byId.get('E')!)).toBe(false);
  });

  it('Shift는 더하고 빼고, 조상이 함께 골라지면 자식은 빠진다', () => {
    expect([...toggled(new Set(['T', 'M']), ['M', 'G'])]).toEqual(['T', 'G']);
    expect(
      topSelected(NODES, new Set(['F', 'T', 'M'])).map((n) => n.id),
    ).toEqual(['F', 'M']);
  });

  it('범위 선택은 시작한 곳 바로 아래 노드 중 닿은 것만', () => {
    const range = { x: 90, y: 90, width: 530, height: 100 };
    expect(marqueeTargets(NODES, boxes, range, null)).toEqual(['F', 'M']);
    expect(
      marqueeTargets(
        NODES,
        boxes,
        { x: 110, y: 110, width: 80, height: 300 },
        'F',
      ),
    ).toEqual(['G', 'T']);
  });
});

describe('옮기기 (CV-12)', () => {
  it('Shift면 더 많이 움직인 축만 남긴다', () => {
    expect(lockAxis({ x: 30, y: -10 }, true)).toEqual({ x: 30, y: 0 });
    expect(lockAxis({ x: 5, y: -10 }, true)).toEqual({ x: 0, y: -10 });
    expect(lockAxis({ x: 5, y: -10 }, false)).toEqual({ x: 5, y: -10 });
  });

  it('여러 개를 부모 기준 자리에서 같은 거리만큼, 바뀐 노드만 덮는다', () => {
    const preview = movePreview([byId.get('T')!, byId.get('M')!], {
      x: 5,
      y: 7,
    });
    expect(preview.get('T')).toEqual({ x: 25, y: 307 });
    const shown = new Map(
      applyPreview(NODES, preview).map((node) => [node.id, node]),
    );
    expect(shown.get('M')).toMatchObject({ x: 605, y: 107 });
    expect(shown.get('F')).toBe(byId.get('F'));
  });

  it('방향키는 1px, Shift면 10px', () => {
    expect(nudgeOf('ArrowLeft', false)).toEqual({ x: -1, y: 0 });
    expect(nudgeOf('ArrowDown', true)).toEqual({ x: 0, y: 10 });
    expect(nudgeOf('Enter', false)).toBeUndefined();
  });
});

describe('옮긴 뒤 부모 (R-6)', () => {
  it('놓은 곳의 가장 안쪽 프레임이 새 부모, 프레임 밖이면 최상위, 화면 프레임은 그대로', () => {
    expect(reparentsAfterMove(NODES, ['T'], { x: 950, y: 300 })).toEqual([
      { id: 'T', parent: 'E' },
    ]);
    expect(reparentsAfterMove(NODES, ['M'], { x: 150, y: 150 })).toEqual([
      { id: 'M', parent: 'F' },
    ]);
    expect(reparentsAfterMove(NODES, ['T'], { x: 600, y: 2000 })).toEqual([
      { id: 'T', parent: null },
    ]);
    expect(reparentsAfterMove(NODES, ['T'], { x: 200, y: 200 })).toEqual([]);
    expect(reparentsAfterMove(NODES, ['E'], { x: 150, y: 150 })).toEqual([]);
  });
});
