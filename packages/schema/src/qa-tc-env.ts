import type { QaTcResult } from './qa-tc.ts';

export const QaTcColumnKind = {
  envResult: 'env_result',
} as const;

export const QA_TC_ENV_NAMES = [
  '안드로이드',
  '갤럭시 폴드',
  'iPhone',
  'iPad',
  '갤럭시 탭',
  'macOS',
  'Windows',
] as const;

const ENV_RESULT_VALUES: Record<string, QaTcResult | null> = {
  '할 일': null,
  '진행 전': null,
  '진행 중': 'in_progress',
  성공: 'pass',
  완료: 'pass',
  실패: 'fail',
  pass: 'pass',
  p: 'pass',
  fail: 'fail',
  f: 'fail',
  'in progress': 'in_progress',
  in_progress: 'in_progress',
  'n/a': null,
  na: null,
  'n.a.': null,
  'n.a': null,
  block: 'in_progress',
  blocked: 'in_progress',
};

/** 환경 결과 표기를 저장 값으로 변환, 알 수 없는 값은 undefined */
export function qaTcEnvResultValue(
  text: string,
): QaTcResult | null | undefined {
  const key = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (key === '') {
    return null;
  }
  return Object.hasOwn(ENV_RESULT_VALUES, key)
    ? ENV_RESULT_VALUES[key]
    : undefined;
}

/** 환경 이름 비교 키, 대소문자와 앞뒤 공백 무시 */
export function qaTcEnvNameKey(name: string): string {
  return name.trim().toLowerCase();
}

/** 환경별 결과 열의 표시 이름 */
export function qaTcEnvColumnName(column: {
  label: string;
  title: string;
}): string {
  return column.title.trim() !== '' ? column.title : column.label;
}
