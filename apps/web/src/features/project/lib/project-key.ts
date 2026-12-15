import { ProjectKey } from '@polaris/schema';

const NOT_KEY_CHAR = /[^A-Z0-9]/g;

/** 키 입력: 대문자로 바꾸고 영문 · 숫자 밖의 글자는 버린다 */
export function normalizeKeyInput(value: string): string {
  return value.toUpperCase().replace(NOT_KEY_CHAR, '');
}

export function isValidProjectKey(value: string): boolean {
  return ProjectKey.safeParse(value).success;
}

/** 키 옆에 보이는 첫 이슈 번호 (A05) */
export function firstIssueLabel(key: string): string {
  return `${key || 'KEY'}-1`;
}
