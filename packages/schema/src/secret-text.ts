import { isPasswordPlaceholder, looksRandom, wordsOf } from './secret-value.ts';

/** 글 안에서 비밀 부분을 지운 자리 */
export const SECRET_REMOVED_MARK = '[비밀 값 지움]';

/** 글 안의 비밀 부분 */
export interface SecretRange {
  readonly index: number;
  readonly length: number;
}

/** 키 · 토큰 전체. 개인 키는 머리글만 적은 글은 빼고 내용이 이어질 때만 본다 */
const TOKENS: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----(?:[\s\S]{1,10000}?-----END [A-Z ]*PRIVATE KEY-----|(?:(?:\s|\\n)+[A-Za-z0-9+/=]{16,})+)/g,
  /\b(?:sk|pk|rk)[-_](?:live|test|ant|proj)[-_][\w-]{8,}/g,
  /\bsk-[A-Za-z0-9]{16,}/g,
  /\bgh[opsru]_\w{16,}/g,
  /\bgithub_pat_\w{16,}/g,
  /\bglpat-[\w-]{16,}/g,
  /\b(?:AKIA|ASIA)[A-Z0-9]{12,}/g,
  /\bAIza[\w-]{20,}/g,
  /\bxox[abeoprs]-[\w-]{8,}/g,
  /\beyJ[\w-]{8,}\.[\w-]{8,}(?:\.[\w-]+)?/g,
  /\bwhsec_\w{16,}/g,
];
/** 자리만 보여 주려고 적은 키: `sk_live_xxxxxxxx` · `ghp_your_token_here` */
const TOKEN_PLACEHOLDER = /x{4,}|your[-_]|example/i;

/** 주소 안의 비밀번호. 내 컴퓨터(localhost) 주소는 비밀로 보지 않는다 */
const URL_PASSWORD =
  /(:\/\/[^\s:@/]*:)([^\s/]+)@(?!(?:localhost|127\.0\.0\.1|\[::1\])(?:[:/\s]|$))/g;
/** `API_KEY=` · `client_secret=` 뒤의 값 */
const ASSIGNED =
  /((?:KEY|SECRET|TOKEN|PASSWORD)[ \t]{0,3}=[ \t]{0,3}["'`]?)([^\s"'`&]+)/gi;

const rangeOf = (index: number, value: string): SecretRange => ({
  index,
  length: value.length,
});

function tokenRanges(text: string): SecretRange[] {
  return TOKENS.flatMap((pattern) =>
    [...text.matchAll(pattern)]
      .filter(([token]) => !TOKEN_PLACEHOLDER.test(token))
      .map(({ index, 0: token }) => rangeOf(index, token)),
  );
}

/** pattern의 둘째 묶음(값)이 비밀이면 그 부분만 */
function valueRanges(
  text: string,
  pattern: RegExp,
  isSecret: (value: string) => boolean,
): SecretRange[] {
  return [...text.matchAll(pattern)].flatMap(
    ({ index, 1: before = '', 2: value = '' }) =>
      isSecret(value) ? [rangeOf(index + before.length, value)] : [],
  );
}

/** 겹치는 범위를 하나로 합친다 */
function merged(ranges: readonly SecretRange[]): SecretRange[] {
  const result: SecretRange[] = [];
  for (const range of [...ranges].sort((a, b) => a.index - b.index)) {
    const last = result.at(-1);
    const lastEnd = last ? last.index + last.length : 0;
    if (last && range.index < lastEnd) {
      const end = Math.max(lastEnd, range.index + range.length);
      result[result.length - 1] = {
        index: last.index,
        length: end - last.index,
      };
    } else {
      result.push(range);
    }
  }
  return result;
}

/**
 * 글 속 비밀 부분을 앞에서부터 찾는다(공통 문서 설계 4절, AC-CM-07): 알려진 키 모양 · 주소 안의 비밀번호 ·
 * `…KEY/SECRET/TOKEN/PASSWORD=` 뒤의 긴 난수. 글에는 커밋 해시 · 이미지 해시가 흔해서
 * 예시 칸(looksLikeSecret)보다 좁게 본다. 이름 없이 적은 난수는 찾지 못한다
 */
export function secretRanges(text: string): SecretRange[] {
  return merged([
    ...tokenRanges(text),
    ...valueRanges(
      text,
      URL_PASSWORD,
      (value) => !isPasswordPlaceholder(value),
    ),
    ...valueRanges(text, ASSIGNED, (value) => wordsOf(value).some(looksRandom)),
  ]);
}

/** 글에 비밀 부분이 있는지 */
export function hasSecret(text: string): boolean {
  return secretRanges(text).length > 0;
}

/** 비밀 부분만 mark로 바꾼 글 */
export function maskSecrets(text: string, mark = SECRET_REMOVED_MARK): string {
  return secretRanges(text).reduceRight(
    (masked, { index, length }) =>
      masked.slice(0, index) + mark + masked.slice(index + length),
    text,
  );
}
