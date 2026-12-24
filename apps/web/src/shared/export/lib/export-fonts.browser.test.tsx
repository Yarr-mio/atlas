import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/ui/fonts.css';
import { embeddedFontCss } from '@/shared/export/lib/font-css';
import { fontFaceRules } from '@/shared/export/lib/font-face-rules';
import { withFonts } from '@/shared/export/lib/with-fonts';
import { fontFacesOf } from '@/shared/fonts/testing/font-faces';

const FAMILY = 'Broken Font';
const BROKEN_URL = '/broken-font.woff2';
const FONT = `16px "${FAMILY}"`;
const RECEIVING = {
  signal: new AbortController().signal,
  progress: () => undefined,
};

function addBrokenFont() {
  const style = document.createElement('style');
  style.textContent = `@font-face { font-family: "${FAMILY}"; src: url("${BROKEN_URL}") format("woff2"); }`;
  document.head.append(style);
  return style;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.head
    .querySelectorAll('style')
    .forEach((style) => style.textContent.includes(FAMILY) && style.remove());
});

describe('내보내기 글꼴', () => {
  it('못 받은 글꼴은 다음 내보내기에서 다시 받고, 받은 글꼴은 다시 받지 않는다', async () => {
    addBrokenFont();
    let online = false;
    const urls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      urls.push(input as string);
      return online
        ? Promise.resolve(new Response('font'))
        : Promise.reject(new TypeError('Failed to fetch'));
    });
    expect(await embeddedFontCss(RECEIVING)).toContain(BROKEN_URL);
    const asked = urls.length;
    online = true;
    const css = await embeddedFontCss(RECEIVING);
    expect(urls).toHaveLength(asked * 2);
    expect(css).not.toContain(BROKEN_URL);
    expect(css).toContain('data:');
    await embeddedFontCss(RECEIVING);
    expect(urls).toHaveLength(asked * 2);
  });

  it('화면에서 받지 못한 글꼴만 새 주소로 다시 받는다', async () => {
    addBrokenFont();
    await expect(document.fonts.load(FONT)).rejects.toThrow();
    const rules = fontFaceRules().map(({ rule }) => rule.cssText);
    await withFonts(() => Promise.resolve());
    const renewed = fontFaceRules().map(({ rule }) => rule.cssText);
    expect(renewed.filter((css, index) => css !== rules[index])).toEqual([
      expect.stringContaining(`${BROKEN_URL}?retry=`),
    ]);
    expect(fontFacesOf(FAMILY).map(({ status }) => status)).toEqual([
      'unloaded',
    ]);
  });
});
