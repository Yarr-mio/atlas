/** 제목 줄의 앞부분: `#` 1~6개와 빈칸 */
const MARKER = /^(#{1,6})[ \t]+/;
const LINE_BREAK = /[\n\r\u2028\u2029]/;
const BLANKS = ' \t';
const HASHES = '#';
const H2_LEVEL = 2;

export interface MarkdownHeading {
  /** `#`의 수 */
  readonly level: number;
  readonly title: string;
}

/** end 앞에서 chars에 든 글자가 이어지는 동안 앞으로 간 자리 */
function skipBack(text: string, end: number, chars: string): number {
  let at = end;
  while (at > 0 && chars.includes(text.charAt(at - 1))) {
    at -= 1;
  }
  return at;
}

/**
 * 한 줄이 제목이면 수준과 글. 뒤에 붙인 닫는 `#`과 빈칸은 뺀다. 코드 블록 안인지는 부르는 쪽이 본다.
 * 정규식 하나로 앞뒤를 함께 맞추면 빈칸이 긴 줄에서 되짚기가 길어져, 뒤에서부터 한 번만 훑는다
 */
export function markdownHeading(line: string): MarkdownHeading | undefined {
  const marker = MARKER.exec(line);
  if (!marker?.[1] || LINE_BREAK.test(line)) {
    return undefined;
  }
  const level = marker[1].length;
  const body = line.slice(marker[0].length);
  if (body === '') {
    // 빈칸만 둘 이상이면 마지막 빈칸을 글로 친다. 이미 저장된 문서의 절 경계를 바꾸지 않는다
    const blanks = marker[0].slice(level);
    return blanks.length > 1 ? { level, title: blanks.slice(-1) } : undefined;
  }
  const beforeBlank = skipBack(body, body.length, BLANKS);
  const beforeHashes = skipBack(body, beforeBlank, HASHES);
  const end = skipBack(body, beforeHashes, BLANKS);
  // 닫는 `#`만 남은 줄(`## ##`)은 첫 글자를 글로 친다
  return { level, title: body.slice(0, Math.max(end, 1)) };
}

/** 한 줄이 H2면 그 글 */
export function markdownH2(line: string): string | undefined {
  const heading = markdownHeading(line);
  return heading?.level === H2_LEVEL ? heading.title : undefined;
}
