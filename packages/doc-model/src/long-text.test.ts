import { describe, expect, it } from 'vitest';
import { markdownSections } from './markdown-sections.ts';
import { withoutTrailingBreaks } from './trailing-breaks.ts';
import { parseWikilinks } from './wikilinks.ts';

/** AI가 한 번에 쓸 수 있는 길이. 되짚는 정규식으로는 십여 초에서 몇 분이 걸린다 */
const LENGTH = 200_000;
/** 되짚기가 다시 생겨도 테스트가 오래 멈추지 않을 길이. 제목은 빈칸 수의 세제곱으로 늘던 자리다 */
const GAP = ' '.repeat(5_000);
const FAST_ENOUGH_MS = 1_000;

describe('한쪽으로 치우친 긴 글도 바로 읽는다', () => {
  it.each<[string, () => unknown]>([
    ['가운데 빈칸이 긴 제목', () => markdownSections(`## a${GAP}b`)],
    [
      '닫는 # 앞뒤 빈칸이 긴 제목',
      () => markdownSections(`## a${GAP}#${GAP}b`),
    ],
    ['닫지 않은 [[', () => parseWikilinks('['.repeat(LENGTH))],
    [
      '닫지 않은 백틱',
      () => parseWikilinks(`a${'`'.repeat(LENGTH)}${'x'.repeat(LENGTH)}`),
    ],
    ['닫지 않은 주석', () => parseWikilinks('<!--'.repeat(LENGTH / 4))],
    ['글 앞의 빈 줄', () => withoutTrailingBreaks(`${'\n'.repeat(LENGTH)}a`)],
  ])('%s', (_, read) => {
    const start = performance.now();
    read();
    expect(performance.now() - start).toBeLessThan(FAST_ENOUGH_MS);
  });
});

describe('끝의 줄바꿈 빼기', () => {
  it.each([
    ['a\n\n', 'a'],
    ['a\n\nb\n', 'a\n\nb'],
    ['\n\n', ''],
    ['', ''],
    ['a \n', 'a '],
  ])('%j → %j', (text, expected) => {
    expect(withoutTrailingBreaks(text)).toBe(expected);
  });
});
