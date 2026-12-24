import { describe, expect, it } from 'vitest';
import { dropAfter, MoveStep, stepAfter } from '@/editors/erd/lib/column-order';

const ITEMS = ['a', 'b', 'c'].map((id) => ({ id }));

describe('컬럼 순서', () => {
  it('끌어 놓은 줄의 자리로 간다', () => {
    expect(dropAfter(ITEMS, 'a', 'c')).toBe('c');
    expect(dropAfter(ITEMS, 'c', 'a')).toBeNull();
    expect(dropAfter(ITEMS, 'c', 'b')).toBe('a');
  });

  it('제자리 · 없는 항목이면 옮기지 않는다', () => {
    expect(dropAfter(ITEMS, 'a', 'a')).toBeUndefined();
    expect(dropAfter(ITEMS, 'x', 'a')).toBeUndefined();
    expect(dropAfter(ITEMS, 'a', 'x')).toBeUndefined();
  });

  it('한 칸씩 옮기고 끝에서는 멈춘다', () => {
    expect(stepAfter(ITEMS, 'b', MoveStep.Up)).toBeNull();
    expect(stepAfter(ITEMS, 'b', MoveStep.Down)).toBe('c');
    expect(stepAfter(ITEMS, 'a', MoveStep.Up)).toBeUndefined();
    expect(stepAfter(ITEMS, 'c', MoveStep.Down)).toBeUndefined();
  });
});
