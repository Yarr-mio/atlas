import type { FixedDocEdit } from '@polaris/doc-model';
import {
  EnvironmentItemType,
  looksLikeSecret,
  SECRET_VALUE_MESSAGE,
} from '@polaris/schema';

const { environment, env_var } = EnvironmentItemType.enum;

const DUPLICATE: Readonly<Record<EnvironmentItemType, string>> = {
  [environment]: '같은 이름의 환경이 있습니다',
  [env_var]: '같은 레포에 같은 이름의 변수가 있습니다',
};
const INVALID_NAME: Readonly<Record<EnvironmentItemType, string>> = {
  [environment]: '비워 두거나 # | [ ] 를 쓸 수 없고 120자까지입니다',
  [env_var]: '영문 대문자 · 숫자 · _ 만 쓰고 영문 대문자로 시작합니다',
};
const INVALID_URL = 'http:// · https://로 시작하는 주소를 120자까지 적습니다';
const TOO_LONG = '값이 너무 깁니다';
const MISSING = '이미 지워진 항목입니다';
const Field = { Name: 'name', Url: 'url' } as const;
const Reason = { Duplicate: 'duplicate', Invalid: 'invalid' } as const;

/** 거부된 편집을 칸 아래 안내 문구로. 받아들였으면 null. text는 적은 글(안내 문구에 넣지 않는다) */
export function editMessage(
  type: EnvironmentItemType,
  edit: FixedDocEdit,
  text = '',
): string | null {
  if (edit.ok) {
    return null;
  }
  if (edit.reason === Reason.Duplicate) {
    return DUPLICATE[type];
  }
  if (edit.reason !== Reason.Invalid) {
    return MISSING;
  }
  if (edit.fields.includes(Field.Name)) {
    return INVALID_NAME[type];
  }
  if (edit.fields.includes(Field.Url)) {
    return INVALID_URL;
  }
  return looksLikeSecret(text) ? SECRET_VALUE_MESSAGE : TOO_LONG;
}
