import { secretRanges } from './secret-text.ts';

/** 찾은 자리를 보이는 표시 */
export const MARK = '«비밀»';

/** 찾은 자리마다 MARK로 바꾼 글. 테스트의 기대값에서 어디를 찾았는지 한눈에 보인다 */
export function markSecrets(text: string): string {
  const parts: string[] = [];
  let from = 0;
  for (const { index, length } of secretRanges(text)) {
    parts.push(text.slice(from, index), MARK);
    from = index + length;
  }
  return [...parts, text.slice(from)].join('');
}
