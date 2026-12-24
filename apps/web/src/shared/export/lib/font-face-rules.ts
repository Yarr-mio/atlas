export interface FontFaceRuleAt {
  readonly rule: CSSFontFaceRule;
  readonly sheet: CSSStyleSheet;
  readonly index: number;
}

/** 다른 출처의 스타일시트는 규칙을 못 읽는다 */
function rulesOf(sheet: CSSStyleSheet): CSSRule[] {
  try {
    return [...sheet.cssRules];
  } catch {
    return [];
  }
}

/** 페이지 스타일시트의 @font-face 규칙과 그 자리 */
export function fontFaceRules(): FontFaceRuleAt[] {
  return [...document.styleSheets].flatMap((sheet) =>
    rulesOf(sheet).flatMap((rule, index) =>
      rule instanceof CSSFontFaceRule ? [{ rule, sheet, index }] : [],
    ),
  );
}

/** CSS 글 안 url(...)의 주소를 바꾼다. 파일이 아닌 data 주소는 그대로 둔다 */
export const replaceFontUrls = (
  css: string,
  change: (url: string) => string,
): string =>
  css.replace(
    /url\("(?!data:)([^"]+)"\)/g,
    (_, url: string) => `url("${change(url)}")`,
  );
