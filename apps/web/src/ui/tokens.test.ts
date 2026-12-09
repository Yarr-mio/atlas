import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8');
const [palettePart = '', themePart = ''] = css.split('@theme');

const COLOR_RESET = '--color-*';
const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const DEFINED_PALETTE = new Set(
  [...palettePart.matchAll(/(--palette-[\w-]+):/g)].map((match) => match[1]),
);
const USED_PALETTE = [...themePart.matchAll(/var\((--palette-[\w-]+)\)/g)].map(
  (match) => match[1],
);
const COLOR_TOKENS = [
  ...themePart.matchAll(/(--color-[\w-]+):\s*([^;]+);/g),
].filter(([, name]) => name !== COLOR_RESET);

describe('tokens.css', () => {
  it('hex 색은 팔레트에만 있다', () => {
    expect(themePart.match(HEX)).toBeNull();
  });

  it('의미 토큰이 참조하는 팔레트 변수는 모두 정의돼 있다', () => {
    const missing = USED_PALETTE.filter((name) => !DEFINED_PALETTE.has(name));
    expect(missing).toEqual([]);
  });

  it('색 의미 토큰은 팔레트 변수 하나만 가리킨다', () => {
    const notPalette = COLOR_TOKENS.filter(
      ([, , value]) => !/^var\(--palette-[\w-]+\)$/.test(value ?? ''),
    );
    expect(COLOR_TOKENS.length).toBeGreaterThan(0);
    expect(notPalette).toEqual([]);
  });

  it('Tailwind 기본 색을 끈다', () => {
    expect(themePart).toContain(`${COLOR_RESET}: initial;`);
  });
});
