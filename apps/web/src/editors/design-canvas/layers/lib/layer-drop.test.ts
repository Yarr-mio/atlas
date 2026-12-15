import { type ScreenNodeView } from '@polaris/doc-model';
import type { ScreenNodeType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  LayerDropPosition,
  layerDropPlace,
  layerDropPosition,
} from '@/editors/design-canvas/layers/lib/layer-drop';
import {
  layerAncestors,
  layerName,
  visibleLayerRows,
} from '@/editors/design-canvas/layers/lib/layer-rows';
import { nextLayerSelection } from '@/editors/design-canvas/layers/lib/layer-selection';

interface NodeInput {
  readonly id: string;
  readonly type: ScreenNodeType;
  readonly parent: string | null;
  readonly depth: number;
  readonly index: number;
  readonly siblingCount: number;
}

function node(input: NodeInput): ScreenNodeView {
  return {
    ...input,
    name: '',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    design: {},
  };
}

/** 프레임 A > (그룹 G > 텍스트 T) · 버튼 B, 프레임 C, 메모 M (깊이 우선) */
const A = node({
  id: 'a',
  type: 'frame',
  parent: null,
  depth: 0,
  index: 0,
  siblingCount: 3,
});
const G = node({
  id: 'g',
  type: 'group',
  parent: 'a',
  depth: 1,
  index: 0,
  siblingCount: 2,
});
const T = node({
  id: 't',
  type: 'text',
  parent: 'g',
  depth: 2,
  index: 0,
  siblingCount: 1,
});
const B = node({
  id: 'b',
  type: 'rectangle',
  parent: 'a',
  depth: 1,
  index: 1,
  siblingCount: 2,
});
const C = node({
  id: 'c',
  type: 'frame',
  parent: null,
  depth: 0,
  index: 1,
  siblingCount: 3,
});
const M = node({
  id: 'm',
  type: 'rectangle',
  parent: null,
  depth: 0,
  index: 2,
  siblingCount: 3,
});
const NODES = [A, G, T, B, C, M];

const place = (
  dragged: string,
  id: string,
  position: LayerDropPosition,
  expanded = false,
) =>
  layerDropPlace({
    nodes: NODES,
    dragged,
    target: { id, position },
    expanded,
  });

describe('레이어 행 놓을 자리(CV-34)', () => {
  it('프레임 · 그룹은 가운데가 안, 위 · 아래 가장자리가 사이다. 다른 종류는 반으로 나눈다', () => {
    expect(layerDropPosition(0.1, true)).toBe(LayerDropPosition.Before);
    expect(layerDropPosition(0.5, true)).toBe(LayerDropPosition.Inside);
    expect(layerDropPosition(0.9, true)).toBe(LayerDropPosition.After);
    expect(layerDropPosition(0.4, false)).toBe(LayerDropPosition.Before);
    expect(layerDropPosition(0.6, false)).toBe(LayerDropPosition.After);
  });

  it('사이에 놓으면 대상과 같은 부모의 그 자리, 같은 형제 안에서는 자기 자리를 빼고 센다', () => {
    expect(place('m', 'a', LayerDropPosition.Before)).toEqual({
      parent: null,
      index: 0,
    });
    expect(place('a', 'm', LayerDropPosition.After)).toEqual({
      parent: null,
      index: 2,
    });
    expect(place('m', 'b', LayerDropPosition.Before)).toEqual({
      parent: 'a',
      index: 1,
    });
    expect(place('t', 'c', LayerDropPosition.After)).toEqual({
      parent: null,
      index: 2,
    });
  });

  it('펼친 부모 바로 아래에 놓으면 그 첫 자식 자리다', () => {
    expect(place('m', 'a', LayerDropPosition.After, true)).toEqual({
      parent: 'a',
      index: 0,
    });
  });

  it('안에 놓으면 그 프레임 · 그룹의 맨 앞(마지막 행)이고, 다른 종류 안에는 못 넣는다', () => {
    expect(place('m', 'g', LayerDropPosition.Inside)).toEqual({
      parent: 'g',
      index: Number.POSITIVE_INFINITY,
    });
    expect(place('m', 'b', LayerDropPosition.Inside)).toBeNull();
  });

  it('자기 자신 · 자기 하위 · 지금 자리 그대로는 null', () => {
    expect(place('a', 'a', LayerDropPosition.Inside)).toBeNull();
    expect(place('a', 'g', LayerDropPosition.Inside)).toBeNull();
    expect(place('a', 't', LayerDropPosition.After)).toBeNull();
    expect(place('g', 'b', LayerDropPosition.Before)).toBeNull();
    expect(place('b', 'a', LayerDropPosition.Inside)).toBeNull();
  });
});

describe('레이어 행 목록', () => {
  it('접은 부모의 하위를 빼고, 자식이 있는 행만 접을 수 있다', () => {
    const rows = visibleLayerRows(NODES, new Set(['a', 'm']));
    expect(rows.map((row) => row.node.id)).toEqual(['a', 'c', 'm']);
    expect(rows.map((row) => [row.hasChildren, row.collapsed])).toEqual([
      [true, true],
      [false, false],
      [false, false],
    ]);
  });

  it('이름: 프레임은 화면 ID + 이름, 이름 없는 텍스트는 글, 나머지는 종류 이름', () => {
    expect(layerName({ ...A, name: '공고 목록', screenId: 'SCR-010' })).toBe(
      'SCR-010 공고 목록',
    );
    expect(layerName({ ...T, text: '공고 상세' })).toBe('공고 상세');
    expect(layerName(B)).toBe('사각형');
    expect(layerName({ ...B, name: '저장 버튼' })).toBe('저장 버튼');
  });

  it('조상은 가까운 부모부터', () => {
    expect(layerAncestors(NODES, 't')).toEqual(['g', 'a']);
    expect(layerAncestors(NODES, 'm')).toEqual([]);
  });

  it('그냥 누르면 그 행만, Shift · ⌘는 더하고 뺀다', () => {
    const one = nextLayerSelection(new Set(['a']), 'b', false);
    expect([...one]).toEqual(['b']);
    const two = nextLayerSelection(one, 'c', true);
    expect([...two]).toEqual(['b', 'c']);
    expect([...nextLayerSelection(two, 'b', true)]).toEqual(['c']);
  });
});
