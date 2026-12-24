import { FIXED_DOC_NAME_MAX } from '@polaris/schema';

const PRINTABLE_ASCII = /^[\x20-\x7e]+$/;
const LOWER_THEN_UPPER = /([a-z0-9])([A-Z])/g;
const ACRONYM_THEN_WORD = /([A-Z])([A-Z][a-z])/g;
const NOT_NAME = /[^A-Za-z0-9_]+/g;
const STARTS_WITH_DIGIT = /^\d/;
const ONLY_UNDERSCORES = /^_*$/;

/** 이름에 쓸 수 있는 글자로 바꾼다. 바꾸고 나니 `_`만 남거나 한글 등이 섞였으면 null */
export function toColumnName(name: string): string | null {
  if (name.length > FIXED_DOC_NAME_MAX || !PRINTABLE_ASCII.test(name)) {
    return null;
  }
  const safe = name.trim().replace(NOT_NAME, '_');
  if (ONLY_UNDERSCORES.test(safe) && safe !== name) {
    return null;
  }
  return STARTS_WITH_DIGIT.test(safe) ? `_${safe}` : safe;
}

/** 테이블 이름 규칙(snake_case)에 맞춘다: `SavedPosting` → `saved_posting` */
export function toTableName(name: string): string | null {
  const safe = toColumnName(name);
  return (
    safe
      ?.replace(LOWER_THEN_UPPER, '$1_$2')
      .replace(ACRONYM_THEN_WORD, '$1_$2')
      .toLowerCase() ?? null
  );
}
