import type { TextRange } from './private-key.ts';
import { randomRanges } from './secret-value.ts';

/** 쉼표로 붙은 다음 이름(`,PORT=` · `,commit:`). 난수를 이름으로 보지 않게 환경 변수 모양이 아니면 짧은 것만 */
const NEXT_NAME = '(?:[A-Z][A-Z0-9_]{0,40}|[A-Za-z_][\\w.-]{0,18})[:=]';
/** 빈칸 · 따옴표 · `&` · 붙어 있는 다음 이름 전까지 */
const VALUE = new RegExp(`^(?:[^\\s"'\`&,;]|[,;](?!${NEXT_NAME}))+`);

/** `API_KEY=값` · `client_secret = "값"`에서 값 앞까지 */
const EQUALS = /(?:KEY|SECRET|TOKEN|PASSWORD)[ \t]{0,3}=[ \t]{0,3}["'`]?/gi;

/** 이름이 `key`뿐이면 비밀이 아닌 해시가 많아 보지 않는다. 앞에 다른 말이 붙은 것만 */
const NAMED_KEY =
  '(?<=[A-Za-z0-9][_-]?|[가-힣][_-]|(?:access|secret|api|private) )KEY';
/**
 * `API_KEY: 값` · `"apiKey": "값"` · `**TOKEN:** 값` · `token: Bearer 값`.
 * 주소의 `://token:비밀번호@`는 주소 규칙이 본다
 */
const COLON = new RegExp(
  String.raw`(?<!:\/\/[\w-]{0,40})(?:${NAMED_KEY}|SECRET|TOKEN|PASSWORD)["'\`*\\]{0,3}[ \t]{0,3}[:：]\*{0,2}[ \t]{0,20}\\?["'\`]?(?:Bearer )?`,
  'gi',
);
/** 콜론 뒤에 흔한 주소와 이미지 digest. 비밀번호가 든 주소는 주소 규칙이 본다 */
const ADDRESS_OR_DIGEST =
  /(?<![a-z0-9+.-])[a-z][a-z0-9+.-]{0,20}:\/\/[^\s)>\]|<]*|sha256:[0-9a-f]*/gi;
/** `uploads/2026/12/23/logo`: 낱말과 숫자로만 된 경로 */
const PATH_PART = /^(?:[a-z]+\d{0,3}|\d*)$/;
const isPath = (word: string): boolean =>
  word.split('/').every((part) => PATH_PART.test(part));

/** 값이 아닌 글과의 경계: 표의 칸 · 태그 · 링크 · 글자로 적은 줄바꿈 · 한글 같은 다른 글자 */
const BOUNDARY = /[|<]|\]\(|\\[nr]|[^!-~]+/g;
const OPENING = '[({<*';
const CLOSING = ',;:.)}]>*\\';

const blank = (found: string): string => ' '.repeat(found.length);

/** 조각에서 비밀이 있는 자리. 앞뒤에 붙은 괄호 · 쉼표 · 마침표는 뺀다 */
function secretIn(
  piece: string,
  isSecret: (word: string) => boolean,
): TextRange[] {
  const found = randomRanges(piece).filter(({ index, length }) =>
    isSecret(piece.slice(index, index + length)),
  );
  if (found.length === 0) {
    return [];
  }
  const firstStart = found.reduce(
    (least, { index }) => Math.min(least, index),
    piece.length,
  );
  const lastEnd = found.reduce(
    (most, { index, length }) => Math.max(most, index + length),
    0,
  );
  let start = 0;
  while (start < firstStart && OPENING.includes(piece.charAt(start))) {
    start += 1;
  }
  let end = piece.length;
  // 정규식으로 끝을 다듬으면 쉼표가 이어지는 긴 글에서 자리마다 다시 훑는다
  while (end > lastEnd && CLOSING.includes(piece.charAt(end - 1))) {
    end -= 1;
  }
  return [{ index: start, length: end - start }];
}

/** 값을 경계에서 나눠 조각마다 본다 */
function secretsInValue(
  value: string,
  isSecret: (word: string) => boolean,
): TextRange[] {
  const boundaries = [...value.matchAll(BOUNDARY)];
  const starts = [0, ...boundaries.map(({ index, 0: b }) => index + b.length)];
  return starts.flatMap((start, order) =>
    secretIn(value.slice(start, boundaries[order]?.index), isSecret).map(
      ({ index, length }) => ({ index: start + index, length }),
    ),
  );
}

/**
 * 이름마다 바로 뒤의 값에서 비밀의 자리. 이름을 먼저 모두 찾아, 앞 값이 뒤 이름을 삼키지 않게 한다.
 * 값은 다음 이름까지만 읽어 이름이 되풀이되는 긴 글도 한 번만 훑는다
 */
function secretsAfter(
  text: string,
  name: RegExp,
  secretsIn: (value: string) => TextRange[],
): TextRange[] {
  const starts = [...text.matchAll(name)].map(
    ({ index, 0: found }) => index + found.length,
  );
  return starts.flatMap((start, order) => {
    const value = VALUE.exec(text.slice(start, starts[order + 1]))?.[0];
    return secretsIn(value ?? '').map(({ index, length }) => ({
      index: start + index,
      length,
    }));
  });
}

/** 이름 뒤에 `=`이나 `:`으로 이어진 긴 난수의 자리. 값 밖의 글은 넣지 않는다 */
export const assignedSecretRanges = (text: string): TextRange[] => [
  ...secretsAfter(text, EQUALS, (value) => secretsInValue(value, () => true)),
  ...secretsAfter(text, COLON, (value) =>
    secretsInValue(
      value.replace(ADDRESS_OR_DIGEST, blank),
      (word) => !isPath(word),
    ),
  ),
];
