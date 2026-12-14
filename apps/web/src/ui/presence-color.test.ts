import { PresenceColor } from '@polaris/schema';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRESENCE_TOKEN } from '@/ui/presence-color';

const css = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8');

function paletteOf(token: string): string | undefined {
  return new RegExp(`--color-${token}:\\s*var\\((--palette-[\\w-]+)\\)`).exec(
    css,
  )?.[1];
}

function hexOf(palette: string): string | undefined {
  return new RegExp(`${palette}:\\s*(#[0-9a-fA-F]+)`).exec(css)?.[1];
}

const BLUE_HEXES = new Set(
  [...css.matchAll(/--palette-blue-[\w-]+:\s*(#[0-9a-fA-F]+)/g)].map(
    (match) => match[1],
  ),
);

describe('접속자 이름표 색 (C-13)', () => {
  it.each(PresenceColor.options)(
    '%s는 정의된 토큰이고 Atlas 파랑과 겹치지 않는다',
    (color) => {
      const palette = paletteOf(PRESENCE_TOKEN[color]);
      expect(palette).toBeDefined();
      expect(palette).not.toMatch(/^--palette-blue-/);
      expect(BLUE_HEXES.has(hexOf(palette ?? ''))).toBe(false);
    },
  );

  it('사람마다 다른 색이 되도록 색 키마다 토큰이 다르다', () => {
    const palettes = PresenceColor.options.map((color) =>
      paletteOf(PRESENCE_TOKEN[color]),
    );
    expect(new Set(palettes).size).toBe(palettes.length);
  });
});
