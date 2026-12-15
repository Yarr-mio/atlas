import type { Node } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import { canvasNodeBox, canvasNodeBoxes } from '@/editors/canvas/lib/node-box';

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
