import type { TextRange } from './private-key.ts';

/** 서비스 키 · 토큰 · 개인 키의 알려진 모양 */
const KEY_PATTERNS: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(?:sk|pk|rk)[-_](?:live|test|ant|proj)[-_]\w+/,
  /\bsk-[A-Za-z0-9]{16,}/,
  /\bgh[opsru]_\w{16,}/,
  /\bgithub_pat_\w{16,}/,
  /\bglpat-[\w-]{16,}/,
  /\b(?:AKIA|ASIA)[A-Z0-9]{12,}/,
  /\bAIza[\w-]{20,}/,
  /\bxox[abeoprs]-[\w-]{8,}/,
  // `-eyJ…`가 되풀이되는 긴 글에서 자리마다 끝까지 훑지 않게 낱말 첫머리만 본다
  /(?<![\w-])eyJ[\w-]{8,}\.[\w-]{8,}/,
  /\bwhsec_\w{16,}/,
];

/** 주소 안의 비밀번호: `postgres://user:<비밀번호>@host` */
const URL_PASSWORD = /:\/\/[^\s:@/]*:([^\s@/]+)@/;
/** 예시로 쓰는 자리 글자 */
const PASSWORD_PLACEHOLDER =
  /^(?:<.*>|\$\{?.*\}?|\*+|x+|pass(?:word)?|pw|secret|changeme|example)$/i;

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** 낱말을 잇는 글자. 이것으로 나눈 조각이 길면 사람이 지은 이름이 아니다 */
const WORD_BREAK = /[^A-Za-z0-9+/=]+|\/(?=[a-z]+(?:\/|$))/g;
const RANDOM_LENGTH = 20;
const RANDOM_DISTINCT = 10;
const HAS_LETTER = /[A-Za-z]/;
const HAS_LOWER = /[a-z]/;
const HAS_UPPER = /[A-Z]/;
const HAS_DIGIT = /\d/;

/** 긴 난수처럼 보이는 조각인지 */
function looksRandom(part: string): boolean {
  return (
    part.length >= RANDOM_LENGTH &&
    HAS_LETTER.test(part) &&
    HAS_DIGIT.test(part) &&
    new Set(part).size >= RANDOM_DISTINCT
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

export const isPasswordPlaceholder = (password: string): boolean =>
  PASSWORD_PLACEHOLDER.test(password);

function hasUrlPassword(value: string): boolean {
  const password = URL_PASSWORD.exec(value)?.[1];
  return password !== undefined && !isPasswordPlaceholder(password);
}

/** 비밀처럼 보이는 값(키 모양 · 긴 난수 · 주소 안 비밀번호)인지. 환경 변수 예시 저장을 막는다(AC-CM-07) */
export function looksLikeSecret(value: string): boolean {
  const text = value.trim();
  return (
    KEY_PATTERNS.some((pattern) => pattern.test(text)) ||
    hasUrlPassword(text) ||
    (UUID.test(text) && new Set(text).size >= RANDOM_DISTINCT) ||
    randomRanges(text).length > 0
  );
}
