import type { TextRange } from './private-key.ts';
import { isPlainValue, startsProse } from './plain-value.ts';
import { randomRanges } from './random-value.ts';

/** 쉼표로 붙은 다음 이름(`,PORT=` · `,commit:`). 난수를 이름으로 보지 않게 환경 변수 모양이 아니면 짧은 것만 */
const NEXT_NAME = '(?:[A-Z][A-Z0-9_]{0,40}|[A-Za-z_][\\w.-]{0,18})[:=]';
/** 빈칸 · 따옴표 · `&` · 붙어 있는 다음 이름 전까지 */
const VALUE = new RegExp(`^(?:[^\\s"'\`&,;]|[,;](?!${NEXT_NAME}))+`);

/** 값의 모양과 상관없이 비밀로 보는 이름. `KEY`는 비밀이 아닌 것이 많아 값이 난수처럼 보일 때만 본다 */
const ANY_VALUE_NAME = '(?<anyValue>SECRET|TOKEN|PASSWORD)';
/** 공개 키는 비밀이 아니다 */
const NOT_PUBLIC = '(?<!PUBLIC[_ -]?)';

/** `API_KEY=값` · `client_secret = "값"`에서 값 앞까지. `===` · `=>`는 값을 넣는 글이 아니다 */
const EQUALS = new RegExp(
  String.raw`(?:${NOT_PUBLIC}KEY|${ANY_VALUE_NAME})[ \t]{0,3}=(?![=>])(?<space>[ \t]{0,3})["'\`]?`,
  'gi',
);

/** 이름이 `key`뿐이면 비밀이 아닌 해시가 많아 보지 않는다. 앞에 다른 말이 붙은 것만 */
const NAMED_KEY =
  '(?<=[A-Za-z0-9][_-]?|[가-힣][_-]|(?:access|secret|api|private) )KEY';
/**
 * `API_KEY: 값` · `"apiKey": "값"` · `**TOKEN:** 값` · `token: Bearer 값`.
 * 주소의 `://token:비밀번호@`는 주소 규칙이 보고, `arn:…:secret:이름`은 비밀의 이름이다
 */
const COLON = new RegExp(
  String.raw`(?<!:\/\/[\w-]{0,40})(?:${NOT_PUBLIC}${NAMED_KEY}|(?<!:)${ANY_VALUE_NAME})["'\`*\\]{0,3}[ \t]{0,3}[:：]\*{0,2}(?<space>[ \t]{0,20})\\?["'\`]?(?:Bearer )?`,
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

interface Limits {
  /** 앞은 여기까지만 줄인다 */
  readonly startMax: number;
  /** 뒤는 여기까지만 줄인다 */
  readonly endMin: number;
}

/** 앞뒤에 붙은 괄호 · 쉼표 · 마침표를 뺀 자리 */
function trimmed(piece: string, { startMax, endMin }: Limits): TextRange {
  let start = 0;
  while (start < startMax && OPENING.includes(piece.charAt(start))) {
    start += 1;
  }
  let end = piece.length;
  // 정규식으로 끝을 다듬으면 쉼표가 이어지는 긴 글에서 자리마다 다시 훑는다
  while (
    end > Math.max(start, endMin) &&
    CLOSING.includes(piece.charAt(end - 1))
  ) {
    end -= 1;
  }
  return { index: start, length: end - start };
}

/** 조각에서 긴 난수가 있는 자리 */
function randomIn(
  piece: string,
  isSecret: (word: string) => boolean,
): TextRange[] {
  const found = randomRanges(piece).filter(({ index, length }) =>
    isSecret(piece.slice(index, index + length)),
  );
  if (found.length === 0) {
    return [];
  }
  const start = found.reduce(
    (least, { index }) => Math.min(least, index),
    piece.length,
  );
  const end = found.reduce(
    (most, { index, length }) => Math.max(most, index + length),
    0,
  );
  return [trimmed(piece, { startMax: start, endMin: end })];
}

/** 값을 경계에서 나눠 조각마다 긴 난수를 찾는다 */
function randomInValue(
  value: string,
  isSecret: (word: string) => boolean,
): TextRange[] {
  const boundaries = [...value.matchAll(BOUNDARY)];
  const starts = [0, ...boundaries.map(({ index, 0: b }) => index + b.length)];
  return starts.flatMap((start, order) =>
    randomIn(value.slice(start, boundaries[order]?.index), isSecret).map(
      ({ index, length }) => ({ index: start + index, length }),
    ),
  );
}

/** 설명 글인지 가릴 때 값 뒤로 읽는 거리 */
const AFTER_LENGTH = 8;

/** 이름 바로 뒤에 적은 값 */
interface AssignedValue {
  readonly value: string;
  /** 값 뒤에 이어지는 글의 첫머리 */
  readonly after: string;
  /** 이름과 값 사이를 띄었는지 */
  readonly spaced: boolean;
}

/** 모양과 상관없이 이름 바로 뒤의 값. 자리 표시 · 숫자 · 평범한 낱말 · 설명 글은 뺀다 */
function anyValue({ value, after, spaced }: AssignedValue): TextRange[] {
  const boundary = value.search(BOUNDARY);
  const piece = boundary < 0 ? value : value.slice(0, boundary);
  const range = trimmed(piece, { startMax: piece.length, endMin: 0 });
  const word = piece.slice(range.index, range.index + range.length);
  const rest = value.slice(piece.length) + after;
  return isPlainValue(piece) ||
    isPlainValue(word) ||
    startsProse(word, { spaced, after: rest })
    ? []
    : [range];
}

interface ValueRule {
  /** 값에서 긴 난수의 자리 */
  readonly randomIn: (value: string) => TextRange[];
  /** 값에서 비밀이 아닌 부분을 같은 길이의 빈칸으로 */
  readonly read?: (value: string) => string;
}

/**
 * 이름마다 바로 뒤의 값에서 비밀의 자리. 이름을 먼저 모두 찾아, 앞 값이 뒤 이름을 삼키지 않게 한다.
 * 값은 다음 이름까지만 읽어 이름이 되풀이되는 긴 글도 한 번만 훑는다
 */
function secretsAfter(
  text: string,
  name: RegExp,
  { randomIn: find, read = (value) => value }: ValueRule,
): TextRange[] {
  const names = [...text.matchAll(name)].map(({ index, 0: found, groups }) => ({
    start: index + found.length,
    spaced: (groups?.['space'] ?? '') !== '',
    takesAny: groups?.['anyValue'] !== undefined,
  }));
  return names.flatMap(({ start, spaced, takesAny }, order) => {
    const found = VALUE.exec(text.slice(start, names[order + 1]?.start))?.[0];
    const value = read(found ?? '');
    const end = start + value.length;
    const random = find(value);
    const ranges =
      random.length === 0 && takesAny
        ? anyValue({
            value,
            spaced,
            after: text.slice(end, end + AFTER_LENGTH),
          })
        : random;
    return ranges.map(({ index, length }) => ({
      index: start + index,
      length,
    }));
  });
}

/** 이름 뒤에 `=`이나 `:`으로 이어진 비밀의 자리. 값 밖의 글은 넣지 않는다 */
export const assignedSecretRanges = (text: string): TextRange[] => [
  ...secretsAfter(text, EQUALS, {
    randomIn: (value) => randomInValue(value, () => true),
  }),
  ...secretsAfter(text, COLON, {
    randomIn: (value) => randomInValue(value, (word) => !isPath(word)),
    read: (value) => value.replace(ADDRESS_OR_DIGEST, blank),
  }),
];
