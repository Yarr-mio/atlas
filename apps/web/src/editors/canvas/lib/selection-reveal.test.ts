import type { Edge, Node } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import { VIEW_MARGIN } from '@/editors/canvas/lib/canvas-config';
import {
  centerIfHidden,
  selectedBox,
} from '@/editors/canvas/lib/selection-reveal';

const node = (id: string, x: number, selected = false): Node => ({
  id,
  position: { x, y: 0 },
  data: {},
  measured: { width: 100, height: 40 },
  selected,
});

const SIZE = { width: 800, height: 600 };
const AT_100 = { x: 0, y: 0, zoom: 1 };

describe('selectedBox', () => {
  it('하나만 고른 노드의 자리', () => {
    expect(selectedBox([node('a', 0), node('b', 300, true)], [])).toEqual({
      x: 300,
      y: 0,
      width: 100,
      height: 40,
    });
  });

  it('고른 선은 두 노드 가운데의 중간 점', () => {
    const edge: Edge = { id: 'e', source: 'a', target: 'b', selected: true };
    expect(selectedBox([node('a', 0), node('b', 300)], [edge])).toEqual({
      x: 200,
      y: 20,
      width: 0,
      height: 0,
    });
  });

  it('부모 있는 노드는 캔버스 전체 좌표의 자리', () => {
    const frame = node('frame', 2000);
    const child: Node = {
      ...node('child', 40, true),
      parentId: 'frame',
      position: { x: 40, y: 30 },
    };
    expect(selectedBox([frame, child], [])).toEqual({
      x: 2040,
      y: 30,
      width: 100,
      height: 40,
    });
  });

  it('고른 것이 없거나 여럿이면 없다', () => {
    expect(selectedBox([node('a', 0)], [])).toBeUndefined();
    expect(
      selectedBox([node('a', 0, true), node('b', 300, true)], []),
    ).toBeUndefined();
  });
});

describe('centerIfHidden', () => {
  it('여백 안에 다 보이면 옮기지 않는다', () => {
    const box = { x: 100, y: 100, width: 100, height: 40 };
    expect(centerIfHidden(box, AT_100, SIZE, VIEW_MARGIN)).toBeNull();
  });

  it('오른쪽 여백에 걸리면 배율은 두고 가운데로 옮긴다', () => {
    const box = { x: 700, y: 100, width: 100, height: 40 };
    const zoom = 2;
    const next = centerIfHidden(box, { ...AT_100, zoom }, SIZE, VIEW_MARGIN);
    expect(next?.zoom).toBe(zoom);
    const middleY = (VIEW_MARGIN.top + SIZE.height - VIEW_MARGIN.bottom) / 2;
    expect(next).toEqual({
      x: SIZE.width / 2 - 750 * zoom,
      y: middleY - 120 * zoom,
      zoom,
    });
  });
});
