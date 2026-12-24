import {
  type Receiving,
  whileReceiving,
} from '@/shared/export/lib/export-limit';
import {
  fontFaceRules,
  replaceFontUrls,
} from '@/shared/export/lib/font-face-rules';

const LOADING: FontFaceLoadStatus = 'loading';
const FAILED: readonly FontFaceLoadStatus[] = ['error'];
const UNFINISHED: readonly FontFaceLoadStatus[] = [...FAILED, LOADING];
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
 * 글꼴 받기를 응답이 오는 동안 기다린다. 전에 못 받은 글꼴은 시작할 때 다시 받는다. 받는 중인 글꼴은 앞 내보내기가
 * 실패했을 때만 멈춘 것으로 보고 다시 받는다(실패하자마자 받으면 아직 끊긴 망에서 또 멈춘다)
 */
export async function withFonts<T>(
  work: (receiving: Receiving) => Promise<T>,
): Promise<T> {
  renewFonts(lastFailed ? UNFINISHED : FAILED);
  lastFailed = false;
  try {
    return await whileReceiving(work);
  } catch (cause) {
    lastFailed = true;
    throw cause;
  }
}

/**
 * 지금 받는 중인 글꼴이 모두 끝날 때까지. 하나 끝날 때마다 알린다. document.fonts.ready는 다시 받게 한 뒤에도
 * 처음 멈춘 요청을 계속 기다려 쓰지 않는다
 */
export async function loadingFontsDone({
  signal,
  progress,
}: Receiving): Promise<void> {
  const waited = new Set<FontFace>();
  const next = () =>
    [...document.fonts].filter(
      (face) => face.status === LOADING && !waited.has(face),
    );
  for (
    let faces = next();
    faces.length > 0 && !signal.aborted;
    faces = next()
  ) {
    faces.forEach((face) => waited.add(face));
    await Promise.all(
      faces.map(({ loaded }) => loaded.then(progress, progress)),
    );
  }
}
