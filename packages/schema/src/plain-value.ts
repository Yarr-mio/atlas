import { isPlaceholder, isTokenPlaceholder } from './secret-placeholder.ts';

/** 숫자뿐인 값과 기간 · 크기: `MAX_TOKEN=4096` · `ACCESS_TOKEN: 15m` */
const NUMBER = /^[\d.,_]+(?:ms|[smhdk]|[km]b)?$/i;
/** 타입 · 상태 · 권한 · 만드는 명령처럼 값 자리에 적는 평범한 낱말 */
const PLAIN_WORDS: ReadonlySet<string> = new Set([
  'any',
  'bcrypt',
  'bearer',
  'boolean',
  'false',
  'hash',
  'hidden',
  'jwt',
  'no',
  'none',
  'null',
  'number',
  'openssl',
  'optional',
  'read',
  'required',
  'string',
  'tbd',
  'text',
  'todo',
  'token',
  'true',
  'undefined',
  'unknown',
  'uuid',
  'value',
  'write',
  'yes',
]);
/** `:=` · `{`처럼 기호뿐인 글 */
const SYMBOLS = /^[^\p{L}\p{N}]*$/u;
/** 값이 아니라 가리키는 글: 주소 · 클라우드 자원 이름 · 비밀 저장소 */
const REFERENCE = /^(?:[a-z][a-z0-9+.-]{0,20}:\/\/|arn:|sha256:|ssm:|vault:)/i;
/** 비밀을 둔 자리: `/atlas/prod/db-password` */
const PATH = /^(?:\/[a-z][\w.-]*){2,}$/i;
/** 코드: `getToken()` · `process.env.API_TOKEN` */
const CODE = /^[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*(?:\(|$)/;
const CODE_MARK = /[.(]/;
const LETTERS = /^[A-Za-z]+$/;

const isCode = (value: string): boolean =>
  CODE_MARK.test(value) && CODE.test(value);

/** `PASSWORD` · `SECRET` · `TOKEN` 뒤에 있어도 비밀이 아닌 값 */
export const isPlainValue = (value: string): boolean =>
  SYMBOLS.test(value) ||
  NUMBER.test(value) ||
  PLAIN_WORDS.has(value.toLowerCase()) ||
  isPlaceholder(value) ||
  isTokenPlaceholder(value) ||
  REFERENCE.test(value) ||
  PATH.test(value) ||
  isCode(value);

/** 설명 글의 첫 낱말인지: `TOKEN: ask the admin` · `TOKEN: JWT를 쓴다`. 셸(`PASSWORD=값 명령`)은 띄지 않고 쓴다 */
export const startsProse = (
  word: string,
  { spaced, after }: { spaced: boolean; after: string },
): boolean =>
  LETTERS.test(word) &&
  (/^[^!-~\s]/.test(after) || (spaced && /^[ \t]+[^\s!-@[-`{-~]/.test(after)));
