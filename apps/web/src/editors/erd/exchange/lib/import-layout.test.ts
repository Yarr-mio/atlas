import { describe, expect, it } from 'vitest';
import { ErdItemType } from '@polaris/schema';
import {
  ErdImportChangeKind,
  planErdImport,
  selectErd,
} from '@polaris/doc-model';
import {
  layoutTables,
  tableSizesAfter,
} from '@/editors/erd/exchange/lib/import-layout';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';
import { estimateTableSize } from '@/editors/erd/lib/erd-config';
import { newErdDoc, seedErd } from '@/editors/erd/testing/erd-seed';

const size = (height: number) => ({ width: 256, height });
const SIZES = new Map([
  ['a', size(100)],
  ['b', size(300)],
  ['c', size(100)],
]);

describe('가져온 뒤의 테이블 크기', () => {
  it('늘고 준 컬럼 수로 높이를 셈하고 지워질 테이블은 뺀다', () => {
    const doc = newErdDoc();
    const { tables } = seedErd(doc);
    const { source } = parseDbml(
      'Table user { a int\n b int\n c int\n d int\n id int }\nTable team { id int }',
    );
    const erd = selectErd(doc);
    const plan = planErdImport(erd, source);
    const sizes = tableSizesAfter(erd, plan);
    const [team] = plan.changes.filter(
      ({ type, kind }) =>
        type === ErdItemType.enum.table && kind === ErdImportChangeKind.Added,
    );
    expect([...sizes]).toEqual([
      [tables.user, estimateTableSize(5)],
      [team!.id, estimateTableSize(1)],
    ]);
  });
});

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
