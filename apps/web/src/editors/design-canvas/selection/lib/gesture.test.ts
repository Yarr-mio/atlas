import { describe, expect, it } from 'vitest';
import { absoluteBoxes } from '@/editors/design-canvas/selection/lib/geometry';
import {
  finishGesture,
  startGesture,
} from '@/editors/design-canvas/selection/lib/gesture';
import { stepGesture } from '@/editors/design-canvas/selection/lib/gesture-step';
import {
  type GestureContext,
  GestureKind,
  type PointerAt,
  PressKind,
} from '@/editors/design-canvas/selection/lib/gesture-types';
import { NODES } from '@/editors/design-canvas/selection/lib/test-nodes';

function contextOf(selected: readonly string[]): GestureContext {
  return {
    nodes: NODES,
    byId: new Map(NODES.map((node) => [node.id, node])),
    boxes: absoluteBoxes(NODES),
    selected: new Set(selected),
    zoom: 1,
  };
}

const at = (x: number, y: number, shift = false): PointerAt => ({
  canvas: { x, y },
  client: { x, y },
  shift,
  alt: false,
  meta: false,
  ctrl: false,
});

const node = (id: string, label = false) =>
  ({ kind: PressKind.Node, id, label }) as const;

describe('누르기 · 놓기 규칙', () => {
  it('안 고른 것은 누르는 순간 고르고, 여럿 중 하나를 움직이지 않고 놓으면 그것 하나로 좁힌다', () => {
    expect(startGesture(node('T'), at(0, 0), contextOf([])).selection).toEqual(
      new Set(['T']),
    );
    const ctx = contextOf(['T', 'M']);
    const started = startGesture(node('T'), at(0, 0), ctx);
    expect(started.selection).toBeUndefined();
    expect(finishGesture(started.gesture!, ctx).selection).toEqual(
      new Set(['T']),
    );
  });

  it('Shift: 고른 것을 누르기만 하면 빼고, 끌면 빼지 않고 함께 옮긴다', () => {
    const ctx = contextOf(['T', 'M']);
    const click = startGesture(node('M'), at(0, 0, true), ctx);
    expect(finishGesture(click.gesture!, ctx).selection).toEqual(
      new Set(['T']),
    );

    const drag = startGesture(node('M'), at(0, 0, true), ctx);
    const moved = stepGesture(drag.gesture!, at(30, 5, true), ctx);
    expect(moved.kind).toBe(GestureKind.Move);
    const result = finishGesture(moved, ctx);
    expect(result.selection).toBeUndefined();
    expect([...(result.commit?.preview.keys() ?? [])]).toEqual(['T', 'M']);
    expect(result.commit?.preview.get('M')).toEqual({ x: 630, y: 100 });
  });

  it('자식 있는 화면 배경: 누르기만 하면 그 화면, 끌면 그 화면 자식 범위 선택. 이름표는 바로 화면을 고른다', () => {
    const ctx = contextOf([]);
    const click = startGesture(node('F'), at(110, 110), ctx);
    expect(click.gesture?.kind).toBe(GestureKind.Marquee);
    expect(finishGesture(click.gesture!, ctx).selection).toEqual(
      new Set(['F']),
    );

    const range = stepGesture(click.gesture!, at(300, 450), ctx);
    expect(finishGesture(range, ctx).selection).toEqual(new Set(['G', 'T']));

    expect(startGesture(node('F', true), at(110, 90), ctx).selection).toEqual(
      new Set(['F']),
    );
  });
});
