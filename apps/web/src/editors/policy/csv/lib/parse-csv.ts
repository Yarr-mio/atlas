const QUOTE = '"';
const CR = '\r';
const LF = '\n';
const CRLF = `${CR}${LF}`;
const EMPTY = '';
/** `""`(따옴표 칸 안의 따옴표 하나) 길이 */
const ESCAPED_QUOTE_LENGTH = 2;
const DELIMITERS = [',', '\t', ';'] as const;
type Delimiter = (typeof DELIMITERS)[number];

function firstLine(text: string): string {
  const end = text.search(/\r|\n/);
  return end < 0 ? text : text.slice(0, end);
}

/** 구분자: 첫 줄에 가장 많이 나온 쉼표 · 탭 · 세미콜론. 없으면 쉼표 */
export function detectDelimiter(text: string): Delimiter {
  const line = firstLine(text);
  const count = (delimiter: string) => line.split(delimiter).length - 1;
  return DELIMITERS.reduce((best, each) =>
    count(each) > count(best) ? each : best,
  );
}

interface Quoted {
  readonly value: string;
  /** 닫는 따옴표 다음 자리 */
  readonly next: number;
}

/** 여는 따옴표 다음부터 닫는 따옴표까지 읽는다. `""`는 따옴표 하나 */
function readQuoted(text: string, start: number): Quoted {
  let value = EMPTY;
  let index = start;
  while (index < text.length) {
    const char = text.charAt(index);
    if (char !== QUOTE) {
      value += char;
      index += 1;
    } else if (text[index + 1] === QUOTE) {
      value += QUOTE;
      index += ESCAPED_QUOTE_LENGTH;
    } else {
      return { value, next: index + 1 };
    }
  }
  return { value, next: index };
}

const isLineBreak = (char: string) => char === CR || char === LF;

/** 줄바꿈 글자 다음 자리. CRLF는 한 줄바꿈이다 */
const afterLineBreak = (text: string, index: number): number =>
  text.startsWith(CRLF, index) ? index + CRLF.length : index + 1;

/**
 * RFC 4180 CSV를 행 · 칸으로 나눈다. 따옴표 칸 안의 구분자 · 줄바꿈 · `""`를 지원하고
 * 줄바꿈은 CRLF · LF · CR 모두 받는다. 파일 끝 줄바꿈은 빈 행을 만들지 않는다
 */
export function parseCsv(
  text: string,
  delimiter: string = detectDelimiter(text),
): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = EMPTY;
  let index = 0;
  while (index < text.length) {
    const char = text.charAt(index);
    if (char === QUOTE && field === EMPTY) {
      ({ value: field, next: index } = readQuoted(text, index + 1));
      continue;
    }
    if (char === delimiter) {
      row.push(field);
      field = EMPTY;
      index += 1;
    } else if (isLineBreak(char)) {
      rows.push([...row, field]);
      row = [];
      field = EMPTY;
      index = afterLineBreak(text, index);
    } else {
      field += char;
      index += 1;
    }
  }
  if (field !== EMPTY || row.length > 0) {
    rows.push([...row, field]);
  }
  return rows;
}
