import { describe, expect, it } from 'vitest';
import { maskInlineCode } from './inline-code.ts';

describe('maskInlineCode', () => {
  it.each([
    ['한 개로 감싼 코드', 'a `b` c', 'a     c'],
    ['두 개로 감싼 코드', '``b``c', '     c'],
    ['여는 것보다 길게 닫으면 남은 백틱이 다시 연다', '`a``b`c', '      c'],
    ['여는 것보다 짧게 닫으면 묶음 안에서 짝을 짓는다', '```a`b', '     b'],
    ['닫지 않은 백틱', 'a ` b', 'a ` b'],
    ['닫지 않은 묶음은 남은 하나만 둔다', 'a``` b', 'a  ` b'],
    ['백틱이 없는 줄', 'abc', 'abc'],
    ['빈 줄', '', ''],
  ])('%s: %j', (_, line, expected) => {
    expect(maskInlineCode(line)).toBe(expected);
  });
});
