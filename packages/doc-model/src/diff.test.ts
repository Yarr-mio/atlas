import type { DocItem, DocumentContent } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { diffItems } from './diff.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';

function content(items: Record<string, DocItem>): DocumentContent {
  return { meta: { schemaVersion: 1 }, items, links: {} };
}

describe('항목 단위 비교 (L2)', () => {
  it('처음 저장이면 살아 있는 항목만 added다', () => {
    const after = content({
      [A]: { pos: 'a0', title: '로그인', code: 'FR-01' },
      [B]: { pos: 'a1', deleted: true },
    });
    expect(diffItems(null, after)).toEqual([
      { itemKey: A, kind: 'added', label: '로그인', code: 'FR-01', fields: [] },
    ]);
  });

  it('칸 변경 · 순서 이동 · 삭제 · 되살림을 가르고, 그대로인 항목은 뺀다', () => {
    const before = content({
      [A]: { pos: 'a0', title: '로그인', note: 'x' },
      [B]: { pos: 'a1', title: 'B' },
      [C]: { pos: 'a2', title: 'C', deleted: true },
    });
    const after = content({
      [A]: { pos: 'a0', title: '로그인', note: 'y', extra: 1 },
      [B]: { pos: 'a3', title: 'B', deleted: true },
      [C]: { pos: 'a2', title: 'C' },
    });
    expect(diffItems(before, after)).toEqual([
      {
        itemKey: A,
        kind: 'updated',
        label: '로그인',
        code: null,
        fields: ['extra', 'note'],
      },
      { itemKey: B, kind: 'deleted', label: 'B', code: null, fields: [] },
      { itemKey: C, kind: 'restored', label: 'C', code: null, fields: [] },
    ]);
    expect(
      diffItems(
        before,
        content({ ...before.items, [B]: { pos: 'a9', title: 'B' } }),
      ),
    ).toEqual([
      { itemKey: B, kind: 'moved', label: 'B', code: null, fields: [] },
    ]);
    expect(diffItems(before, before)).toEqual([]);
  });

  it('문서에서 없어진 살아 있는 항목은 deleted다', () => {
    const before = content({ [A]: { pos: 'a0', title: 'A' } });
    expect(diffItems(before, content({}))).toEqual([
      { itemKey: A, kind: 'deleted', label: 'A', code: null, fields: [] },
    ]);
  });
});
