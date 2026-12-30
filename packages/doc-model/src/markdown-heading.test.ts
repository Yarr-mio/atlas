import { describe, expect, it } from 'vitest';
import { markdownH2, markdownHeading } from './markdown-heading.ts';

const LONG_GAP = ' '.repeat(5_000);

describe('제목 줄 판정', () => {
  it.each([
    ['## 의도', 2, '의도'],
    ['# a', 1, 'a'],
    ['###### a', 6, 'a'],
    ['##\t의도 ##  ', 2, '의도'],
    ['## C# ', 2, 'C'],
    ['## a # b', 2, 'a # b'],
    ['## a # #', 2, 'a #'],
    ['##   앞 빈칸', 2, '앞 빈칸'],
    ['## ##', 2, '#'],
    ['##  ', 2, ' '],
  ])('%j → H%i %j', (line, level, title) => {
    expect(markdownHeading(line)).toEqual({ level, title });
  });

  it.each(['##', '## ', '##의도', '####### a', ' ## a', '의도', '## a\r', ''])(
    '제목이 아니다: %j',
    (line) => {
      expect(markdownHeading(line)).toBeUndefined();
    },
  );

  it('H2만 고른다', () => {
    expect(['# a', '## b', '### c'].map(markdownH2)).toEqual([
      undefined,
      'b',
      undefined,
    ]);
  });

  it.each([
    ['가운데', `## a${LONG_GAP}b`, `a${LONG_GAP}b`],
    ['앞', `##${LONG_GAP}b`, 'b'],
    ['뒤', `## a${LONG_GAP}`, 'a'],
    ['닫는 # 앞뒤', `## a${LONG_GAP}##${LONG_GAP}`, 'a'],
  ])('빈칸이 아주 긴 제목: %s', (_, line, title) => {
    expect(markdownH2(line)).toBe(title);
  });
});
