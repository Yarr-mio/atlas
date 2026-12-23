import { isPasswordPlaceholder, looksRandom, wordsOf } from './secret-value.ts';

/** 글 안에서 비밀 부분을 지운 자리 */
export const SECRET_REMOVED_MARK = '[비밀 값 지움]';

/** 글 안의 비밀 부분 */
export interface SecretRange {
  readonly index: number;
  readonly length: number;
}

/** 개인 키 줄 사이: 빈칸 · 줄바꿈(`\n`으로 적은 것까지) · 인용 · 주석 · 문자열 잇기처럼 줄마다 붙는 기호 */
const PEM_GAP = String.raw`(?:[\s"'>|#*,]|\\[nr]|\+(?=\s))`;
/**
 * 개인 키. 머리글 · 끝글만 적은 설명 글은 두고, 키 내용이 이어질 때만 본다.
 * 사이의 다른 글까지 지우지 않게 키 내용만 따라간다
 */
const PRIVATE_KEY = new RegExp(
  [
    '-----BEGIN [A-Z ]*PRIVATE KEY-----',
    String.raw`(?:${PEM_GAP}+(?:Proc-Type|DEK-Info): [\w,-]+)*`,
    `(?:${PEM_GAP}+[A-Za-z0-9+/=]{16,})+`,
    `(?:(?:${PEM_GAP}+[A-Za-z0-9+/=]{1,15})?${PEM_GAP}*-----END [A-Z ]*PRIVATE KEY-----)?`,
  ].join(''),
  'g',
);
/** 키 · 토큰 전체. 앞에 밑줄이 붙어도(`_ghp_…_` · `my_ghp_…`) 본다 */
const TOKENS: readonly RegExp[] = [
  PRIVATE_KEY,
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
const PORT_AND_QUERY = /^\d{1,5}[?#]/;
/** 글에 자리만 적은 비밀번호. 예시 칸은 더 좁게 본다(isPasswordPlaceholder) */
const TEXT_PLACEHOLDER = /^(?:\{.*\}|\[.*\]|\.+|…|your[-_].*|비밀번호)$/i;
const isTextPassword = (value: string): boolean =>
  !PORT_AND_QUERY.test(value) &&
  !TEXT_PLACEHOLDER.test(value) &&
  !isPasswordPlaceholder(value);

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
    ...tokenRanges(text),
    ...valueRanges(text, URL_PASSWORD, isTextPassword),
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
