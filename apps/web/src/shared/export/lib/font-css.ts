import { type Receiving, receiveFile } from '@/shared/export/lib/export-limit';
import {
  fontFaceRules,
  replaceFontUrls,
} from '@/shared/export/lib/font-face-rules';

/** 받은 글꼴 파일(주소 → data 주소). 못 받은 것은 남기지 않아 다음 내보내기에서 다시 받는다 */
const received = new Map<string, string>();

const dataUrlOf = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('글꼴 파일을 읽지 못했다'));
    reader.readAsDataURL(blob);
  });

async function receive(url: string, receiving: Receiving): Promise<void> {
  if (received.has(url)) {
    return;
  }
  try {
    received.set(url, await dataUrlOf(await receiveFile(url, receiving)));
  } catch {
    // 못 받은 글꼴은 대체 글꼴로 그린다
  }
}

/** 페이지의 웹 글꼴을 파일 내용까지 담은 CSS. 그림(SVG) 안에서는 바깥 파일을 못 받아 글꼴을 함께 넣어야 한다 */
export async function embeddedFontCss(receiving: Receiving): Promise<string> {
  const urls = new Set<string>();
  const rules = fontFaceRules().map(({ rule, sheet }) =>
    replaceFontUrls(rule.cssText, (url) => {
      const { href } = new URL(url, sheet.href ?? document.baseURI);
      urls.add(href);
      return href;
    }),
  );
  await Promise.all([...urls].map((url) => receive(url, receiving)));
  return rules
    .map((css) => replaceFontUrls(css, (url) => received.get(url) ?? url))
    .join('\n');
}
