import type { TextRange } from './private-key.ts';

/** 낱말을 잇는 글자. 이것으로 나눈 조각이 길면 사람이 지은 이름이 아니다 */
const WORD_BREAK = /[^A-Za-z0-9+/=]+|\/(?=[a-z]+(?:\/|$))/g;
const RANDOM_LENGTH = 20;
const RANDOM_DISTINCT = 10;
const HAS_LETTER = /[A-Za-z]/;
const HAS_LOWER = /[a-z]/;
const HAS_UPPER = /[A-Z]/;
const HAS_DIGIT = /\d/;

/** `ProductionServerName` → Production · Server · Name */
const CAMEL_WORD = /[A-Z]?[a-z]+|[A-Z]+(?![a-z])/g;
/** 이름의 낱말은 평균 5 ~ 6글자, 대소문자가 고르게 섞인 난수는 2 ~ 3글자에서 끊긴다 */
const CAMEL_WORD_AVERAGE = 4;

/** 글자로만 된 조각이 낱말을 이은 이름이 아닌지. 대소문자가 섞인 것만 가릴 수 있다 */
function looksShuffled(part: string): boolean {
  const words = part.match(CAMEL_WORD) ?? [];
  return (
    HAS_LOWER.test(part) &&
    HAS_UPPER.test(part) &&
    part.length / words.length < CAMEL_WORD_AVERAGE
  );
}

/** 긴 난수처럼 보이는 조각인지 */
function looksRandom(part: string): boolean {
  return (
    part.length >= RANDOM_LENGTH &&
    HAS_LETTER.test(part) &&
    new Set(part).size >= RANDOM_DISTINCT &&
    (HAS_DIGIT.test(part) || looksShuffled(part))
  );
}

/** `-` · `_`가 섞이는 base64url 키(`token_urlsafe(32)`)가 될 수 있는, 끊기지 않은 글 */
const URL_SAFE_RUN = /[\w-]+/g;
const URL_SAFE_LENGTH = 24;
const URL_SAFE_BREAK = /[-_]/;
const MIXED_LENGTH = 6;
/** `Seoul1` · `Atlas2026`: 사람이 지은 이름의 한 조각 */
const NUMBERED_WORD = /^[A-Za-z][a-z]+\d{1,4}$/;

/** 소문자 · 대문자 · 숫자가 한 조각에 섞였는지. 이름은 조각마다 한두 가지만 쓴다 */
const looksMixed = (part: string): boolean =>
  part.length >= MIXED_LENGTH &&
  HAS_LOWER.test(part) &&
  HAS_UPPER.test(part) &&
  HAS_DIGIT.test(part) &&
  !NUMBERED_WORD.test(part);

const urlSafeKeys = (value: string): TextRange[] =>
  [...value.matchAll(URL_SAFE_RUN)]
    .filter(
      ({ 0: run }) =>
        run.length >= URL_SAFE_LENGTH &&
        run.split(URL_SAFE_BREAK).some(looksMixed),
    )
    .map(({ index, 0: run }) => ({ index, length: run.length }));

/** 낱말을 잇는 글자로 나눈 조각 가운데 긴 난수의 자리 */
function randomWords(value: string): TextRange[] {
  const breaks = [...value.matchAll(WORD_BREAK)];
  const starts = [0, ...breaks.map(({ index, 0: b }) => index + b.length)];
  return starts.flatMap((index, order) => {
    const word = value.slice(index, breaks[order]?.index);
    return looksRandom(word) ? [{ index, length: word.length }] : [];
  });
}

/** 긴 난수의 자리. 두 규칙에 모두 걸린 자리는 겹쳐서 나온다 */
export const randomRanges = (value: string): TextRange[] => [
  ...randomWords(value),
  ...urlSafeKeys(value),
];
