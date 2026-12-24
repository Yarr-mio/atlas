const COMMENT_OPEN = /<!--/g;
const ESCAPED_COMMENT = '&lt;!--';
const WHITESPACE = /\s+/g;
const FENCE_RUN = /`{3,}/g;
const FENCE_MIN = 3;
const FENCE_MARK = '`';
export const PART_SEPARATOR = ' · ';

/** AI용 Markdown의 절 하나 = anchor 하나(6절). itemKey가 없으면 설명 글 */
export interface RenderSection {
  readonly itemKey: string | null;
  readonly name: string;
  readonly tags?: readonly string[];
  readonly repoAlias?: string | null;
  readonly table?: string;
  readonly lines: readonly string[];
}

/** 한 줄 글. 줄바꿈으로 가짜 제목을, 주석으로 가짜 anchor를 만들지 못하게 한다 */
export function oneLine(text: string): string {
  return text
    .replace(WHITESPACE, ' ')
    .replace(COMMENT_OPEN, ESCAPED_COMMENT)
    .trim();
}

/** 빈 조각을 빼고 ` · `로 잇는다 */
export function parts(...values: readonly (string | null)[]): string {
  return values
    .map((value) => oneLine(value ?? ''))
    .filter((value) => value !== '')
    .join(PART_SEPARATOR);
}

/** 앞말이 붙은 조각. 값이 비면 빈 글 */
export function labelled(label: string, value: string | null): string {
  return value === null || value === '' ? '' : `${label} ${value}`;
}

/** 에이전트가 수정 도구에 그대로 넘기는 anchor id(6절) */
export function anchorComment(itemKey: string): string {
  return `<!-- anchor: ${itemKey} -->`;
}

/** 예시 JSON 등 여러 줄 값. 본문에 든 백틱보다 긴 울타리를 쓴다 */
export function codeBlock(label: string, text: string): string[] {
  if (text.trim() === '') {
    return [];
  }
  const longest = Math.max(
    FENCE_MIN - 1,
    ...[...text.matchAll(FENCE_RUN)].map(([run]) => run.length),
  );
  const fence = FENCE_MARK.repeat(longest + 1);
  return [`${label}:`, fence, text, fence];
}
