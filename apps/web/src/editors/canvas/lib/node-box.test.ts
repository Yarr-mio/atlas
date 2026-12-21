import type { Node } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import {
  absoluteOrigin,
  boundsOf,
  canvasNodeBox,
  canvasNodeBoxes,
} from '@/editors/canvas/lib/node-box';

const FALLBACK = { width: 320, height: 160 };

const node = (
  id: string,
  position: { x: number; y: number },
  extra: Pick<Node, 'parentId' | 'measured'> = {},
): Node => ({ id, position, data: {}, ...extra });

describe('canvasNodeBox', () => {
  it('부모가 없으면 노드 위치 그대로', () => {
    const top = node(
      'a',
      { x: 30, y: 40 },
      { measured: { width: 100, height: 50 } },
    );
    expect(canvasNodeBox(top, new Map([['a', top]]), FALLBACK)).toEqual({
      x: 30,
      y: 40,
      width: 100,
      height: 50,
    });
  });

  it('부모 있는 노드는 조상 위치를 모두 더한 캔버스 전체 좌표', () => {
    const nodes = [
      node('frame', { x: 2000, y: 1200 }),
      node('group', { x: 40, y: 60 }, { parentId: 'frame' }),
      node(
        'child',
        { x: 10, y: 20 },
        {
          parentId: 'group',
          measured: { width: 100, height: 40 },
        },
      ),
    ];
    const byId = new Map(nodes.map((each) => [each.id, each]));
    expect(canvasNodeBox(nodes[2]!, byId, FALLBACK)).toEqual({
      x: 2050,
      y: 1280,
      width: 100,
      height: 40,
    });
  });

  it('재지 않은 노드는 fallback 크기', () => {
    const nodes = [
      node('frame', { x: 500, y: 0 }),
      node('child', { x: 10, y: 10 }, { parentId: 'frame' }),
    ];
    expect(canvasNodeBoxes(nodes, FALLBACK)).toEqual([
      { x: 500, y: 0, ...FALLBACK },
      { x: 510, y: 10, ...FALLBACK },
    ]);
  });
});

describe('absoluteOrigin', () => {
  const origins = new Map([['frame', { x: 100, y: 50 }]]);

  it('부모가 없거나(null · undefined) 못 찾으면 자기 위치 그대로', () => {
    expect(absoluteOrigin({ x: 3, y: 4, parent: null }, origins)).toEqual({
      x: 3,
      y: 4,
    });
    expect(absoluteOrigin({ x: 3, y: 4 }, origins)).toEqual({ x: 3, y: 4 });
    expect(absoluteOrigin({ x: 3, y: 4, parent: 'missing' }, origins)).toEqual({
      x: 3,
      y: 4,
    });
  });

  it('부모의 캔버스 기준 왼쪽 위를 더한다(0 · 음수 위치 포함)', () => {
    expect(absoluteOrigin({ x: 0, y: -10, parent: 'frame' }, origins)).toEqual({
      x: 100,
      y: 40,
    });
  });
});

describe('boundsOf', () => {
  it('상자를 모두 담는 사각형에 둘레 여백을 더한다', () => {
    expect(
      boundsOf(
        [
          { x: 10, y: 20, width: 100, height: 50 },
          { x: -30, y: 100, width: 40, height: 40 },
        ],
        5,
      ),
    ).toEqual({ x: -35, y: 15, width: 150, height: 130 });
  });

  it('상자가 없으면 null', () => {
    expect(boundsOf([], 5)).toBeNull();
  });
});
