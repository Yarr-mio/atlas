import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import {
  loadWebFont,
  useWebFont,
  WEB_FONTS,
  type WebFont,
  webFontFamily,
} from '@/shared/fonts';
import { fontFacesOf, isFontLoaded } from '@/shared/fonts/testing/font-faces';

const USED: WebFont = 'gaegu';
const SAMPLE = '공고 목록 Aa';

function Sample({ font }: { font: WebFont | null }) {
  useWebFont(font);
  return (
    <p style={{ fontFamily: font ? webFontFamily(font) : undefined }}>
      {SAMPLE}
    </p>
  );
}

const unusedFamilies = () =>
  Object.entries(WEB_FONTS)
    .filter(([key]) => key !== USED)
    .map(([, { family }]) => family);

describe('웹 글꼴 지연 로딩 (W05 브리핑 결정 9)', () => {
  it('글꼴을 쓰지 않으면 아무 웹 글꼴도 받지 않는다', async () => {
    const screen = await render(<Sample font={null} />);
    await expect.element(screen.getByText(SAMPLE)).toBeVisible();
    for (const { family } of Object.values(WEB_FONTS)) {
      expect(fontFacesOf(family)).toHaveLength(0);
    }
  });

  it('쓰는 글꼴만 받아 글자에 반영하고, 안 쓰는 글꼴은 받지 않는다', async () => {
    const screen = await render(<Sample font={USED} />);
    const text = screen.getByText(SAMPLE);
    await expect.element(text).toBeVisible();
    expect(getComputedStyle(text.element()).fontFamily).toContain(
      WEB_FONTS[USED].family,
    );

    await expect.poll(() => isFontLoaded(WEB_FONTS[USED].family)).toBe(true);
    for (const family of unusedFamilies()) {
      expect(fontFacesOf(family)).toHaveLength(0);
    }
  });

  it('같은 글꼴은 한 번만 받는다', () => {
    expect(loadWebFont(USED)).toBe(loadWebFont(USED));
  });
});
