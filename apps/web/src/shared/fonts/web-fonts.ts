const SANS = 'var(--font-sans)';
const SERIF = 'serif';
const MONO = 'var(--font-mono)';

interface WebFontSource {
  /** @font-face 글꼴 이름(Fontsource) */
  family: string;
  /** 받기 전 · 받지 못했을 때 보일 글꼴 */
  fallback: string;
  /** @font-face 규칙을 페이지에 넣는다. 글꼴 파일은 그 글꼴로 글자를 그릴 때 받는다 */
  load: () => Promise<unknown>;
}

/**
 * 쓰일 때만 받는 웹 글꼴(자체 배포, OFL). 고정 굵기 글꼴은 400 · 700(있는 것만), 가변 글꼴은 모든 굵기.
 * 기본 글꼴(Noto Sans KR · JetBrains Mono)은 ui/fonts.css가 처음부터 넣는다
 */
export const WEB_FONTS = {
  gowun_dodum: {
    family: 'Gowun Dodum',
    fallback: SANS,
    load: () => import('@fontsource/gowun-dodum/400.css'),
  },
  gowun_batang: {
    family: 'Gowun Batang',
    fallback: SERIF,
    load: () =>
      Promise.all([
        import('@fontsource/gowun-batang/400.css'),
        import('@fontsource/gowun-batang/700.css'),
      ]),
  },
  jua: {
    family: 'Jua',
    fallback: SANS,
    load: () => import('@fontsource/jua/400.css'),
  },
  gaegu: {
    family: 'Gaegu',
    fallback: SANS,
    load: () =>
      Promise.all([
        import('@fontsource/gaegu/400.css'),
        import('@fontsource/gaegu/700.css'),
      ]),
  },
  inter: {
    family: 'Inter Variable',
    fallback: SANS,
    load: () => import('@fontsource-variable/inter/wght.css'),
  },
  playfair_display: {
    family: 'Playfair Display Variable',
    fallback: SERIF,
    load: () => import('@fontsource-variable/playfair-display/wght.css'),
  },
  ibm_plex_mono: {
    family: 'IBM Plex Mono',
    fallback: MONO,
    load: () =>
      Promise.all([
        import('@fontsource/ibm-plex-mono/400.css'),
        import('@fontsource/ibm-plex-mono/700.css'),
      ]),
  },
} as const satisfies Record<string, WebFontSource>;

export type WebFont = keyof typeof WEB_FONTS;

/** CSS font-family 값: 웹 글꼴 다음에 대체 글꼴 */
export function webFontFamily(font: WebFont): string {
  const { family, fallback } = WEB_FONTS[font];
  return `'${family}', ${fallback}`;
}
