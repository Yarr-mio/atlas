/** `email_error`에 남기는 오류 코드의 최대 길이 */
export const MAIL_ERROR_MAX_LENGTH = 100;

/** 이름 · 코드를 알 수 없는 오류 */
export const UNKNOWN_MAIL_ERROR = 'UnknownError';

const CODE_SEPARATOR = ':';
/** 코드 꼴(영문 · 숫자 · `_` `.` `-`)만 남긴다. `@`가 들어갈 수 없어 받는 주소가 섞이지 않는다 */
const CODE_PATTERN = /^[A-Za-z0-9_.-]+$/;

function codeToken(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }
  const token = String(value);
  return CODE_PATTERN.test(token) ? token : null;
}

/**
 * 메일러 오류를 저장 · 로그용 코드로 줄인다. 원문(message)은 받는 주소가 섞일 수 있어 버린다.
 * 오류 이름(SES는 `MessageRejected`처럼 이름이 곧 코드)과 SMTP · 시스템 `code`가 있으면 그 코드만 남긴다.
 */
export function mailErrorCode(error: unknown): string {
  if (!(error instanceof Error)) {
    return UNKNOWN_MAIL_ERROR;
  }
  const name = codeToken(error.name) ?? UNKNOWN_MAIL_ERROR;
  const code = 'code' in error ? codeToken(error.code) : null;
  const text = code ? `${name}${CODE_SEPARATOR}${code}` : name;
  return text.slice(0, MAIL_ERROR_MAX_LENGTH);
}
