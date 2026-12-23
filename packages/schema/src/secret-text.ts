import { privateKeyRanges, type TextRange } from './private-key.ts';
import { isPasswordPlaceholder, looksRandom, wordsOf } from './secret-value.ts';

/** 글 안에서 비밀 부분을 지운 자리 */
export const SECRET_REMOVED_MARK = '[비밀 값 지움]';

/** 글 안의 비밀 부분 */
export type SecretRange = TextRange;

/** 키 · 토큰 전체. 앞에 밑줄이 붙어도(`_ghp_…_` · `my_ghp_…`) 본다 */
const TOKENS: readonly RegExp[] = [
  /(?<![A-Za-z0-9])(?:sk|pk|rk)[-_](?:live|test|ant|proj)[-_][\w-]{8,}/g,
  /(?<![A-Za-z0-9])sk-[A-Za-z0-9]{16,}/g,
  /(?<![A-Za-z0-9])gh[opsru]_\w{16,}/g,
  /(?<![A-Za-z0-9])github_pat_\w{16,}/g,
  /(?<![A-Za-z0-9])glpat-[\w-]{16,}/g,
  /(?<![A-Za-z0-9])(?:AKIA|ASIA)[A-Z0-9]{12,}/g,
  /(?<![A-Za-z0-9])AIza[\w-]{20,}/g,
  /(?<![A-Za-z0-9])xox[abeoprs]-[\w-]{8,}/g,
  /(?<![\w-])eyJ[\w-]{8,}\.[\w-]{8,}(?:\.[\w-]+)?/g,
  /(?<![A-Za-z0-9])whsec_\w{16,}/g,
];
/** 자리만 보여 주려고 적은 키(`sk_live_xxxxxxxx` · `ghp_your_token_here`) */
const TOKEN_PLACEHOLDER = /x{6,}|your[-_]|example/i;
/** 숫자 · 대문자가 없으면 이름이다: `pk_test_mode_enabled` */
const PLAIN_NAME = /^[a-z_-]+$/;

/** 주소 안의 비밀번호. 내 컴퓨터(localhost) 주소와 이미지 digest는 비밀로 보지 않는다 */
const URL_PASSWORD =
  /(:\/\/[^\s:@/]*:)([^\s/]+)@(?!sha256:|(?:localhost|127\.0\.0\.1|\[::1\])(?![\w-]|\.\w))/g;
/** `localhost:3000?email=a@b.com`의 포트 */
const PORT_AND_QUERY = /^\d{1,5}\?[^\s=]+=/;
/** 글에 자리만 적은 비밀번호. 예시 칸은 더 좁게 본다(isPasswordPlaceholder) */
const TEXT_PLACEHOLDER = /^(?:\{.*\}|\[.*\]|\.+|…|your[-_].*|비밀번호)$/i;
const isTextPassword = (value: string): boolean =>
  !PORT_AND_QUERY.test(value) &&
  !TEXT_PLACEHOLDER.test(value) &&
  !isPasswordPlaceholder(value);

/** `API_KEY=` · `client_secret=` 뒤의 값 */
const ASSIGNED =
  /((?:KEY|SECRET|TOKEN|PASSWORD)[ \t]{0,3}=[ \t]{0,3}["'`]?)([^\s"'`&]+)/gi;

/**
 * `API_KEY: 값` · `"apiKey": "값"`. 이름이 `key`뿐이면 비밀이 아닌 해시가 많아 보지 않는다.
 * 주소의 `://token:비밀번호@`는 URL_PASSWORD가 본다
 */
const COLON_ASSIGNED =
  /(?<!:\/\/[\w-]{0,40})((?:(?<=[A-Za-z0-9][_-]?)KEY|SECRET|TOKEN|PASSWORD)["'`*]{0,3}[ \t]{0,3}:[ \t]{0,20}["'`]?)([^\s"'`&]+)/gi;
/** 콜론 뒤에 흔한 주소와 이미지 digest */
const ADDRESS_OR_DIGEST = /^[a-z][a-z0-9+.-]{0,20}:\/\/|(?:^|@)sha256:/i;
const hasRandomWord = (value: string): boolean =>
  wordsOf(value).some(looksRandom);

const rangeOf = (index: number, value: string): SecretRange => ({
  index,
  length: value.length,
});

function tokenRanges(text: string): SecretRange[] {
  return TOKENS.flatMap((pattern) =>
    [...text.matchAll(pattern)]
      .filter(
        ([token]) => !TOKEN_PLACEHOLDER.test(token) && !PLAIN_NAME.test(token),
      )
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
    ...privateKeyRanges(text),
    ...tokenRanges(text),
    ...valueRanges(text, URL_PASSWORD, isTextPassword),
    ...valueRanges(text, ASSIGNED, hasRandomWord),
    ...valueRanges(
      text,
      COLON_ASSIGNED,
      (value) => !ADDRESS_OR_DIGEST.test(value) && hasRandomWord(value),
    ),
  ]);
}

/** 글에 비밀 부분이 있는지 */
export function hasSecret(text: string): boolean {
  return secretRanges(text).length > 0;
}

/** 비밀 부분만 mark로 바꾼 글. 비밀이 많아도 글을 한 번만 이어 붙인다 */
export function maskSecrets(text: string, mark = SECRET_REMOVED_MARK): string {
  const parts: string[] = [];
  let from = 0;
  for (const { index, length } of secretRanges(text)) {
    parts.push(text.slice(from, index), mark);
    from = index + length;
  }
  return [...parts, text.slice(from)].join('');
}
