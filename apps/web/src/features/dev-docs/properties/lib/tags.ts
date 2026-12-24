import { DEV_DOC_TAG_MAX, DEV_DOC_TAGS_MAX } from '@polaris/schema';

const TOO_LONG = `태그는 ${DEV_DOC_TAG_MAX}자까지입니다`;
const TOO_MANY = `태그는 문서당 ${DEV_DOC_TAGS_MAX}개까지입니다`;

/** 태그 하나 더하기. 빈 값 · 이미 있는 태그는 그대로 */
export function addTag(tags: readonly string[], input: string): string[] {
  const tag = input.trim();
  return tag === '' || tags.includes(tag) ? [...tags] : [...tags, tag];
}

/** 더하면 서버가 거절할 이유. 더할 수 있거나 바뀌는 것이 없으면 null */
export function tagProblem(
  tags: readonly string[],
  input: string,
): string | null {
  if (input.trim().length > DEV_DOC_TAG_MAX) {
    return TOO_LONG;
  }
  const next = addTag(tags, input);
  return next.length > tags.length && next.length > DEV_DOC_TAGS_MAX
    ? TOO_MANY
    : null;
}
