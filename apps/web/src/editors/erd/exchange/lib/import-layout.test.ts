import { describe, expect, it } from 'vitest';
import { layoutTables } from '@/editors/erd/exchange/lib/import-layout';

const size = (height: number) => ({ width: 256, height });
const SIZES = new Map([
  ['a', size(100)],
  ['b', size(300)],
  ['c', size(100)],
]);

describe('가져온 테이블 자리', () => {
  it('바둑판으로 놓고, 다음 줄은 앞 줄의 가장 높은 테이블 아래에 둔다', () => {
    expect([...layoutTables(SIZES, [])]).toEqual([
      ['a', { x: 0, y: 0 }],
      ['b', { x: 376, y: 0 }],
      ['c', { x: 0, y: 420 }],
    ]);
  });

  it('이미 있는 테이블 아래에 둔다', () => {
    const occupied = [
      { x: -50, y: -500, width: 256, height: 100 },
      { x: 400, y: 0, width: 256, height: 200 },
    ];
    expect(layoutTables(SIZES, occupied).get('a')).toEqual({ x: -50, y: 320 });
  });
});
