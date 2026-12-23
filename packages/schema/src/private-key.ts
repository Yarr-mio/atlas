/** 글 안의 한 부분 */
export interface TextRange {
  readonly index: number;
  readonly length: number;
}

const HEAD = /-----BEGIN [A-Z ]*PRIVATE KEY-----/g;
const TAIL = /-----END [A-Z ]*PRIVATE KEY-----/;
/** 끝글을 찾는 거리. 머리글과 끝글을 멀리 떨어뜨려 적은 글을 통째로 지우지 않게 한다 */
const TAIL_DISTANCE = 10_000;

const RUN = /[A-Za-z0-9+/=]+/y;
const RUNS = /[A-Za-z0-9+/=]+/g;
const KEY_RUN_LENGTH = 16;
/** 대문자와 숫자가 함께 있어야 키 내용이다. 코드 이름(`DocumentStoreService`) · 주소 경로와 가른다 */
const HAS_UPPER = /[A-Z]/;
const HAS_DIGIT = /\d/;
/** 줄 사이에 올 수 있는 것: 빈칸 · 기호 · 보이지 않는 글자. 다른 글(한글 등)이 나오면 키가 끝난 것이다 */
const GAP = /[\s\p{P}\p{S}\p{Cf}]*/uy;
/** 키 내용 앞의 `Proc-Type: 4,ENCRYPTED` · `Comment: …` 줄 */
const HEADER = /[A-Za-z][A-Za-z-]{0,40}:[^\n\\]{0,200}/y;
/** 줄 사이에 낀 짧은 글자(`<br>`의 br · `&#10;`의 10)를 건너뛰는 수와 그 길이 */
const SKIPPED_RUNS_MAX = 2;
const SKIPPED_LENGTH_MAX = 2;
/** 키의 짧은 마지막 줄. 글자만 있는 낱말은 아니다 */
const LAST_LINE = /[0-9+/=]|[a-z][A-Z]/;
const LINE_END = /^(?:$|[\r\n"'`\\])/;

const looksLikeKey = (run: string): boolean =>
  run.length >= KEY_RUN_LENGTH && HAS_UPPER.test(run) && HAS_DIGIT.test(run);

/** text의 at부터 맞는 글. 앞으로만 읽으므로 되짚지 않는다 */
function readAt(pattern: RegExp, text: string, at: number): string {
  pattern.lastIndex = at;
  return pattern.exec(text)?.[0] ?? '';
}

function skipHeaders(text: string): number {
  let at = 0;
  for (;;) {
    const start = at + readAt(GAP, text, at).length;
    const header = readAt(HEADER, text, start);
    if (header === '') {
      return at;
    }
    at = start + header.length;
  }
}

/** 끝글 없이 이어지는 키 내용의 끝. 키 내용이 없으면 0 */
function keyEnd(text: string): number {
  let at = skipHeaders(text);
  let end = 0;
  let skipped = 0;
  while (skipped <= SKIPPED_RUNS_MAX) {
    const start = at + readAt(GAP, text, at).length;
    const run = readAt(RUN, text, start);
    if (run === '') {
      return end;
    }
    at = start + run.length;
    if (looksLikeKey(run)) {
      end = at;
      skipped = 0;
    } else if (
      end > 0 &&
      LAST_LINE.test(run) &&
      LINE_END.test(text.slice(at, at + 1))
    ) {
      return at;
    } else if (run.length <= SKIPPED_LENGTH_MAX) {
      skipped += 1;
    } else {
      return end;
    }
  }
  return end;
}

/** 머리글 뒤에서 지울 길이. 0이면 머리글만 적은 글이다 */
function bodyLength(after: string): number {
  const near = after.slice(0, TAIL_DISTANCE);
  const tail = TAIL.exec(near);
  if (!tail) {
    return keyEnd(after);
  }
  const between = near.slice(0, tail.index).match(RUNS) ?? [];
  return between.some(looksLikeKey) ? tail.index + tail[0].length : 0;
}

/**
 * 개인 키(PEM)의 자리. 끝글이 있고 사이에 키 내용이 있으면 줄을 어떻게 이었든 통째로, 끝글이 없으면 키 내용이 이어지는 데까지.
 * 정규식 하나로 풀면 줄 사이 기호와 내용이 겹쳐 되짚는 시간이 폭발하므로 앞으로만 읽는다
 */
export function privateKeyRanges(text: string): TextRange[] {
  const heads = [...text.matchAll(HEAD)];
  return heads.flatMap(({ index, 0: head }, order) => {
    const start = index + head.length;
    const length = bodyLength(text.slice(start, heads[order + 1]?.index));
    return length > 0 ? [{ index, length: head.length + length }] : [];
  });
}
