import { versionName } from '@polaris/schema';

/** 받침이 있고 ㄹ이 아닌 숫자(영 · 삼 · 육)로 끝나면 "으로", 아니면 "로" */
const EURO_DIGITS: ReadonlySet<string> = new Set(['0', '3', '6']);

/** `v1.0.3으로` · `v1.0.2로`처럼 조사를 붙인 버전 이름 */
export function versionNameRo(label: string): string {
  const name = versionName(label);
  return `${name}${EURO_DIGITS.has(name.at(-1) ?? '') ? '으로' : '로'}`;
}

/** 변경 중에 복원하면 사라지는 것을 알린다(CD-17) */
export const RESTORE_DISCARD_WARNING =
  '태그를 달지 않은 변경은 사라집니다. 남기려면 먼저 새 버전을 다세요';

/** 복원해도 태그는 지워지지 않는다(CD-16) */
export function tagKeptText(currentLabel: string): string {
  return `${versionName(currentLabel)} 태그는 목록에 그대로 남음`;
}
