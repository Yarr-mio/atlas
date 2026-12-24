import type { FixedDocEdit } from '@polaris/doc-model';

const INVALID_NAME = '비워 두거나 # | [ ] 를 쓸 수 없고 120자까지입니다';
const TOO_LONG = '값이 너무 깁니다';
const MISSING = '이미 지워진 항목입니다';
const NAME_FIELD = 'name';
const INVALID = 'invalid';

/** 거부된 편집을 칸 아래 안내 문구로. 받아들였으면 null */
export function editMessage(edit: FixedDocEdit): string | null {
  if (edit.ok) {
    return null;
  }
  if (edit.reason !== INVALID) {
    return MISSING;
  }
  return edit.fields.includes(NAME_FIELD) ? INVALID_NAME : TOO_LONG;
}
