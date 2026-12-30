import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  rejectNewSecrets,
  secretTextOf,
  writtenTexts,
} from '@/modules/dev-doc/fixed-doc-secret-guard.ts';

/** 가짜 값. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const tokenOf = (index: number) =>
  ['ghp', `${String(index).padStart(8, '0')}Aa1Bb2Cc3D`].join('_');
const cutOf = (index: number) => tokenOf(index).slice(0, -1);
const linesOf = (count: number, valueOf: (index: number) => string) =>
  Array.from({ length: count }, (_, index) => valueOf(index)).join('\n');

/** 문서의 글이 before에서 after로 바뀌는 요청을 흉내 낸다 */
function edit(before: string, contents: readonly string[], after = before) {
  let text = before;
  return rejectNewSecrets(
    new Y.Doc(),
    {
      ops: contents.map((content) => ({ op: 'append_section', content })),
      textsOf: () => [secretTextOf(text)],
      writtenOf: writtenTexts,
    },
    () => {
      text = after;
      return 'saved';
    },
  );
}

describe('rejectNewSecrets', () => {
  it('있던 값을 그대로 둔 글은 값이 많아도 저장한다', () => {
    const lines = linesOf(1000, tokenOf);
    expect(edit(lines.replaceAll('\n', '\r\n'), [lines], lines)).toBe('saved');
  });

  it('앞뒤가 잘린 값도 있던 글에 있으면 저장한다', () => {
    const lines = linesOf(20, tokenOf);
    const cut = linesOf(20, cutOf);
    expect(edit(lines, [cut], cut)).toBe('saved');
  });

  it.each([
    ['한 연산', 1],
    ['여러 연산', 50],
  ])(
    '잘린 값이 아주 많으면 오래 찾지 않고 거절한다: %s',
    (_, opCount) => {
      const size = 40_000;
      const part = size / opCount;
      const contents = Array.from({ length: opCount }, (__, op) =>
        linesOf(part, (index) => cutOf(op * part + index)),
      );
      expect(() => edit(linesOf(size, tokenOf), contents)).toThrow('비밀 값');
    },
    3000,
  );

  it('고친 문서에 잘린 값이 아주 많아도 오래 찾지 않고 거절한다', () => {
    const size = 40_000;
    expect(() =>
      edit(linesOf(size, tokenOf), [], linesOf(size, cutOf)),
    ).toThrow('비밀 값');
  }, 3000);
});
