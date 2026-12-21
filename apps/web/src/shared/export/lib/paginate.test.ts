import { describe, expect, it } from 'vitest';
import { paginate } from '@/shared/export/lib/paginate';

const PAGE = 100;
const GAP = 10;
const block = (height: number, keepWithNext = false) => ({
  height,
  keepWithNext,
});

describe('쪽 나누기', () => {
  it('들어갈 때까지 한 쪽에 채우고, 넘치면 다음 쪽에서 시작한다', () => {
    expect(paginate([block(40), block(40), block(40)], PAGE, GAP)).toEqual([
      [0, 1],
      [2],
    ]);
  });

  it('제목은 다음 블록과 함께 들어가지 않으면 다음 쪽으로 넘긴다', () => {
    expect(
      paginate([block(50), block(20, true), block(40)], PAGE, GAP),
    ).toEqual([[0], [1, 2]]);
  });

  it('한 쪽보다 긴 블록은 혼자 한 쪽을 쓴다', () => {
    expect(paginate([block(30), block(250), block(30)], PAGE, GAP)).toEqual([
      [0],
      [1],
      [2],
    ]);
  });

  it('블록이 없으면 쪽도 없다', () => {
    expect(paginate([], PAGE, GAP)).toEqual([]);
  });
});
