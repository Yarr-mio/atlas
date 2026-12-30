import { httpHref } from '@/shared/http-href';

export interface WebTextPart {
  readonly text: string;
  /** 글에서의 시작 위치 */
  readonly start: number;
  /** 열 수 있는 주소, 일반 글이면 null */
  readonly href: string | null;
}

/** 프로토콜이나 www로 시작하는 주소, 도메인 바로 뒤의 한글 조사 제외 */
const WEB_ADDRESS =
  /\b(?:https?:\/\/|www\.)[a-z\d_-]+(?:\.[a-z\d_-]+)*(?::\d+)?(?:[/?#][^\s<>"']*)?/gi;
const SENTENCE_END = /[.,;:!?)\]}]$/;
const CLOSE = ')';

function hasOpenPair(address: string): boolean {
  return address.split('(').length >= address.split(CLOSE).length;
}

/** 주소 뒤에 붙은 문장부호 제거, 짝이 맞는 괄호는 유지 */
function withoutSentenceEnd(address: string): string {
  let trimmed = address;
  while (
    SENTENCE_END.test(trimmed) &&
    !(trimmed.endsWith(CLOSE) && hasOpenPair(trimmed))
  ) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed;
}

/** 글을 웹 주소와 나머지로 나눔 */
export function webTextParts(text: string): WebTextPart[] {
  const parts: WebTextPart[] = [];
  let cursor = 0;
  const pushText = (end: number) => {
    if (end > cursor) {
      parts.push({ text: text.slice(cursor, end), start: cursor, href: null });
    }
  };
  for (const match of text.matchAll(WEB_ADDRESS)) {
    const address = withoutSentenceEnd(match[0]);
    const href = httpHref(address);
    if (href !== null) {
      pushText(match.index);
      parts.push({ text: address, start: match.index, href });
      cursor = match.index + address.length;
    }
  }
  pushText(text.length);
  return parts;
}

export function hasWebAddress(text: string): boolean {
  return webTextParts(text).some(({ href }) => href !== null);
}
