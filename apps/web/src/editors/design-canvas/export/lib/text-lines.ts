/** 글자 너비(px)를 재는 함수. 캔버스 2D measureText를 넘긴다 */
export type MeasureText = (text: string) => number;

const LINE_BREAK = '\n';
/**
 * 줄을 나눌 수 있는 조각: 공백 묶음 · 한글 · 가나 · 한자 한 글자(글자마다 끊을 수 있다) · 나머지 낱말.
 * 화면(white-space: pre-wrap, word-break: normal)과 같은 자리에서 끊는다
 */
const TOKEN = /\s+|[ᄀ-ᇿ぀-ヿ㄰-㆏㐀-鿿가-힯]|[^\sᄀ-ᇿ぀-ヿ㄰-㆏㐀-鿿가-힯]+/g;
const SPACE = /^\s+$/;

/** 줄 너비보다 긴 낱말은 글자 단위로 끊는다(overflow-wrap: break-word) */
function breakWord(
  word: string,
  measure: MeasureText,
  width: number,
): string[] {
  const parts: string[] = [];
  let part = '';
  for (const char of word) {
    if (part && measure(part + char) > width) {
      parts.push(part);
      part = '';
    }
    part += char;
  }
  return [...parts, part];
}

function wrapParagraph(
  paragraph: string,
  measure: MeasureText,
  width: number,
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const token of paragraph.match(TOKEN) ?? []) {
    if (measure(line + token) <= width) {
      line += token;
    } else if (SPACE.test(token)) {
      lines.push(line);
      line = '';
    } else {
      if (line) {
        lines.push(line);
      }
      const pieces = breakWord(token, measure, width);
      lines.push(...pieces.slice(0, -1));
      line = pieces.at(-1) ?? '';
    }
  }
  return [...lines, line];
}

/**
 * 텍스트 노드 글자 → 그릴 줄(화면 텍스트 상자처럼): 줄바꿈 글자에서 나누고, 상자 너비를 넘으면 끊을 수 있는 자리에서 내린다.
 * 줄 끝에서 넘친 공백은 다음 줄로 넘기지 않는다
 */
export function textLines(
  text: string,
  measure: MeasureText,
  width: number,
): string[] {
  return text
    .split(LINE_BREAK)
    .flatMap((paragraph) => wrapParagraph(paragraph, measure, width));
}
