import { withinExportLimit } from '@/shared/export/lib/export-limit';
import {
  fontFaceRules,
  replaceFontUrls,
} from '@/shared/export/lib/font-face-rules';

const FAILED: readonly FontFaceLoadStatus[] = ['error'];
const UNFINISHED: readonly FontFaceLoadStatus[] = ['error', 'loading'];
const QUOTES = /["']/g;
const RETRY_PARAM = 'retry';

let retries = 0;
let lastFailed = false;

function retryUrl(url: string, base: string): string {
  const next = new URL(url, base);
  next.searchParams.set(RETRY_PARAM, String(retries));
  return next.href;
}

const keyOf = (parts: readonly string[]) => parts.join('|').replace(QUOTES, '');

const faceKey = ({ family, weight, style, unicodeRange }: FontFace) =>
  keyOf([family, weight, style, unicodeRange]);

const ruleKey = ({ style }: CSSFontFaceRule) =>
  keyOf([
    style.getPropertyValue('font-family'),
    style.getPropertyValue('font-weight') || 'normal',
    style.getPropertyValue('font-style') || 'normal',
    style.getPropertyValue('unicode-range') || 'U+0-10FFFF',
  ]);

/**
 * 그 상태에 머문 글꼴을 새 주소로 다시 받게 한다. 브라우저는 한 번 못 받은 @font-face를 다시 받지 않고,
 * 멈춘 요청은 같은 주소를 부른 다음 요청까지 붙잡는다
 */
function renewFonts(statuses: readonly FontFaceLoadStatus[]): void {
  const stuck = new Set(
    [...document.fonts]
      .filter(({ status }) => statuses.includes(status))
      .map(faceKey),
  );
  retries += 1;
  for (const { rule, sheet, index } of fontFaceRules()) {
    if (stuck.has(ruleKey(rule))) {
      const css = replaceFontUrls(rule.cssText, (url) =>
        retryUrl(url, sheet.href ?? document.baseURI),
      );
      sheet.deleteRule(index);
      sheet.insertRule(css, index);
    }
  }
}

/**
 * 글꼴을 쓰는 일을 한도까지 기다린다. 전에 못 받은 글꼴은 시작할 때 다시 받는다. 받는 중인 글꼴은 앞 내보내기가
 * 실패했을 때만 멈춘 것으로 보고 다시 받는다(실패하자마자 받으면 아직 끊긴 망에서 또 멈춘다)
 */
export async function withFonts<T>(
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  renewFonts(lastFailed ? UNFINISHED : FAILED);
  lastFailed = false;
  try {
    return await withinExportLimit(work);
  } catch (cause) {
    lastFailed = true;
    throw cause;
  }
}
