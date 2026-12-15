import type { IaNodeView } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import {
  IA_COLUMN_GAP,
  IA_INDENT,
  IA_LIST_GAP,
  IA_NODE_HEIGHT,
  IA_NODE_WIDTH,
  IA_ROW_GAP,
} from '@/editors/ia/lib/ia-config';
import { layoutIa } from '@/editors/ia/lib/ia-layout';

const node = (
  id: string,
  parent: string | null,
  depth: number,
): IaNodeView => ({
  id,
  title: id,
  kind: 'detail',
  parent,
  depth,
  index: 0,
  siblingCount: 1,
});

describe('layoutIa', () => {
  it('최상위는 열들 가운데 위, 열은 한 줄, 그 아래는 들여 쓴 목록이다(C02)', () => {
    const boxes = layoutIa([
      node('root', null, 0),
      node('a', 'root', 1),
      node('a1', 'a', 2),
      node('a11', 'a1', 3),
      node('b', 'root', 1),
    ]);
    const at = Object.fromEntries(boxes.map((box) => [box.id, box]));
    const columnY = IA_NODE_HEIGHT + IA_ROW_GAP;
    const step = IA_NODE_HEIGHT + IA_LIST_GAP;
    expect(at.a).toMatchObject({ x: 0, y: columnY });
    expect(at.a1).toMatchObject({ x: IA_INDENT, y: columnY + step });
    expect(at.a11).toMatchObject({ x: IA_INDENT * 2, y: columnY + step * 2 });
    const bX = IA_INDENT * 2 + IA_NODE_WIDTH + IA_COLUMN_GAP;
    expect(at.b).toMatchObject({ x: bX, y: columnY });
    expect(at.root).toMatchObject({ x: bX / 2, y: 0 });
    expect(boxes.every((box) => box.width === IA_NODE_WIDTH)).toBe(true);
  });

  it('최상위가 여럿이면 옆으로 늘어선다', () => {
    const boxes = layoutIa([node('one', null, 0), node('two', null, 0)]);
    expect(boxes.map((box) => box.x)).toEqual([
      0,
      IA_NODE_WIDTH + IA_COLUMN_GAP,
    ]);
  });
});
