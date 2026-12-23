import { describe, expect, it } from 'vitest';
import { arrowEdges, canConnect } from '@/editors/architecture/lib/arrow-edges';

const node = (id: string) => ({
  id,
  deleted: false,
  kind: 'service' as const,
  name: id,
  repoAlias: null,
  description: '',
});
const VIEW = {
  nodes: [node('web'), node('api'), node('db')],
  arrows: [{ id: 'http', from: 'web', to: 'api', label: 'HTTP' }],
};

describe('구성도 화살표', () => {
  it('두 노드가 마주 보는 쪽을 직각 선으로 잇는다', () => {
    const places = [
      { id: 'web', x: 0, y: 0 },
      { id: 'api', x: 300, y: 10 },
    ];
    expect(arrowEdges(VIEW.arrows, places)).toEqual([
      {
        id: 'http',
        source: 'web',
        sourceHandle: 'right',
        target: 'api',
        targetHandle: 'left',
        label: 'HTTP',
        route: 'step',
      },
    ]);
    expect(arrowEdges(VIEW.arrows, places.slice(1))).toEqual([]);
  });

  it('자신 · 이미 이은 쌍 · 없는 노드는 잇지 않는다', () => {
    expect(canConnect(VIEW, 'api', 'db')).toBe(true);
    expect(canConnect(VIEW, 'api', 'api')).toBe(false);
    expect(canConnect(VIEW, 'web', 'api')).toBe(false);
    expect(canConnect(VIEW, 'api', 'web')).toBe(false);
    expect(canConnect(VIEW, 'api', 'gone')).toBe(false);
  });
});
