import { WEB_FONTS, type WebFont } from '@/shared/fonts/web-fonts';

const requested = new Map<WebFont, Promise<void>>();

/** 글꼴의 @font-face를 한 번만 넣는다. 실패하면 다음 요청 때 다시 받는다 */
export function loadWebFont(font: WebFont): Promise<void> {
  const pending =
    requested.get(font) ??
    WEB_FONTS[font].load().then(
      () => undefined,
      (error: unknown) => {
        requested.delete(font);
        throw error;
      },
    );
  requested.set(font, pending);
  return pending;
}
