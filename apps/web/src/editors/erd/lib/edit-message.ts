import type { FixedDocEdit } from '@polaris/doc-model';
import { ErdItemType, FIXED_DOC_NAME_MAX } from '@polaris/schema';

type NamedType = Exclude<ErdItemType, 'relation'>;

const { table, column } = ErdItemType.enum;

const DUPLICATE: Readonly<Record<NamedType, string>> = {
  [table]: '같은 이름의 테이블이 있습니다',
  [column]: '같은 이름의 컬럼이 있습니다',
};
const INVALID_NAME: Readonly<Record<NamedType, string>> = {
  [table]: `영문 소문자 · 숫자 · _ 로 ${FIXED_DOC_NAME_MAX}자까지 쓰고 숫자로 시작할 수 없습니다`,
  [column]: `영문 · 숫자 · _ 로 ${FIXED_DOC_NAME_MAX}자까지 쓰고 숫자로 시작할 수 없습니다`,
};
const INVALID_VALUE = '값이 너무 깁니다';
const MISSING = '이미 지워진 항목입니다';
const NAME_FIELD = 'name';
const Reason = { Duplicate: 'duplicate', Invalid: 'invalid' } as const;

/** 거부된 편집을 칸 아래 안내 문구로. 받아들였으면 null */
export function editMessage(
  type: NamedType,
  edit: FixedDocEdit,
): string | null {
  if (edit.ok) {
    return null;
  }
  if (edit.reason === Reason.Duplicate) {
    return DUPLICATE[type];
  }
  if (edit.reason === Reason.Invalid) {
    return edit.fields.includes(NAME_FIELD)
      ? INVALID_NAME[type]
      : INVALID_VALUE;
  }
  return MISSING;
}
