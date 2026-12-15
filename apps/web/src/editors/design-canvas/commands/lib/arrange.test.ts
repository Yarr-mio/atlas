import type { ScreenNodeView } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import {
  AlignEdge,
  alignPreview,
  Axis,
  distributePreview,
  ROW_GAP,
  rowPreview,
} from '@/editors/design-canvas/commands/lib/arrange';
import {
  StackMove,
  stackOrders,
} from '@/editors/design-canvas/commands/lib/stacking';

interface NodeInput {
  id: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  parent?: string | null;
}

function node({
  id,
  x,
  y,
  width = 10,
  height = 10,
  parent = null,
}: NodeInput): ScreenNodeView {
  return {
    id,
    type: 'rectangle',
    name: id,
    parent,
    depth: parent === null ? 0 : 1,
    index: 0,
    siblingCount: 1,
    x,
    y,
    width,
    height,
    design: {},
  };
}

const NODES = [
  node({ id: 'f', x: 100, y: 100, width: 400, height: 400 }),
  node({ id: 'a', x: 10, y: 20, width: 20, height: 10, parent: 'f' }),
  node({ id: 'b', x: 100, y: 50, width: 40, height: 30, parent: 'f' }),
  node({ id: 'c', x: 300, y: 5, width: 10, height: 10, parent: 'f' }),
  node({ id: 'm', x: 700, y: 700 }),
];
const all = new Set(['a', 'b', 'c']);
const patches = (preview: ReadonlyMap<string, unknown>) =>
  Object.fromEntries(preview);

describe('정렬 · 간격 · 가로 배치', () => {
  it('왼쪽 · 오른쪽 · 가운데 정렬은 감싸는 상자에 맞추고 움직이지 않는 것은 뺀다', () => {
    expect(patches(alignPreview(NODES, all, AlignEdge.Left))).toEqual({
      b: { x: 10, y: 50 },
      c: { x: 10, y: 5 },
    });
    expect(patches(alignPreview(NODES, all, AlignEdge.Right))).toEqual({
      a: { x: 290, y: 20 },
      b: { x: 270, y: 50 },
    });
    expect(patches(alignPreview(NODES, all, AlignEdge.CenterY))).toEqual({
      a: { x: 10, y: 37.5 },
      b: { x: 100, y: 27.5 },
      c: { x: 300, y: 37.5 },
    });
  });

  it('부모가 달라도 캔버스 위 자리로 맞춘다. 하나면 하지 않는다', () => {
    expect(
      patches(alignPreview(NODES, new Set(['a', 'm']), AlignEdge.Top)),
    ).toEqual({
      m: { x: 700, y: 120 },
    });
    expect(alignPreview(NODES, new Set(['a']), AlignEdge.Top).size).toBe(0);
  });

  it('간격 균등은 양끝을 두고 사이를 같게, 3개부터', () => {
    expect(patches(distributePreview(NODES, all, Axis.X))).toEqual({
      b: { x: 145, y: 50 },
    });
    expect(distributePreview(NODES, new Set(['a', 'b']), Axis.X).size).toBe(0);
  });

  it('가로 자동 배치는 왼쪽부터 간격을 두고 위쪽을 맞춘다', () => {
    expect(patches(rowPreview(NODES, all))).toEqual({
      a: { x: 10, y: 5 },
      b: { x: 30 + ROW_GAP, y: 5 },
      c: { x: 70 + ROW_GAP * 2, y: 5 },
    });
  });
});

describe('겹침 순서', () => {
  const ids = ['p', 'q', 'r', 's'].map((id) => node({ id, x: 0, y: 0 }));
  const orders = (picked: string[], move: StackMove) =>
    stackOrders(ids, new Set(picked), move).map((each) => each.order.join(''));

  it('앞으로 · 뒤로는 한 칸, 맨 앞 · 맨 뒤는 끝까지, 고른 것끼리 순서는 그대로', () => {
    expect(orders(['p', 'r'], StackMove.Forward)).toEqual(['qpsr']);
    expect(orders(['q', 's'], StackMove.Backward)).toEqual(['qpsr']);
    expect(orders(['p', 'r'], StackMove.Front)).toEqual(['qspr']);
    expect(orders(['q', 's'], StackMove.Back)).toEqual(['qspr']);
  });

  it('이미 끝이면 바꾸지 않는다', () => {
    expect(orders(['s'], StackMove.Forward)).toEqual([]);
    expect(orders(['p', 'q'], StackMove.Back)).toEqual([]);
  });
});
