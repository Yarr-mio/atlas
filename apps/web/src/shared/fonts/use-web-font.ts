import { useEffect } from 'react';
import { loadWebFont } from '@/shared/fonts/load-web-font';
import type { WebFont } from '@/shared/fonts/web-fonts';

/** 화면에 쓰이는 글꼴을 받는다. 받기 전 · 받지 못하면 대체 글꼴로 보인다(webFontFamily) */
export function useWebFont(font: WebFont | null): void {
  useEffect(() => {
    if (font) {
      loadWebFont(font).catch(() => undefined);
    }
  }, [font]);
}
