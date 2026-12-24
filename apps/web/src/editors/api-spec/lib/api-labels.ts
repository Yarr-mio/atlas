import type { FixedDocEdit } from '@polaris/doc-model';
import {
  ApiAuth,
  ApiMethod,
  ApiParamIn,
  ApiSchemaKind,
  ApiStatus,
} from '@polaris/schema';
import type { BadgeTone, SelectOption } from '@/ui';

/** 메서드 배지 색(D12). 나머지는 회색 */
export const METHOD_TONE: Readonly<Record<ApiMethod, BadgeTone>> = {
  get: 'success',
  post: 'info',
  put: 'warning',
  patch: 'warning',
  delete: 'danger',
  head: 'neutral',
  options: 'neutral',
};

export const STATUS_TONE: Readonly<Record<ApiStatus, BadgeTone>> = {
  draft: 'neutral',
  stable: 'success',
  deprecated: 'warning',
};

const SUCCESS_FROM = 200;
const REDIRECT_FROM = 300;
const ERROR_FROM = 400;

/** HTTP 상태 번호 배지 색: 2xx 초록 · 4xx · 5xx 빨강 · 그 밖 회색 */
export function httpTone(status: number): BadgeTone {
  if (status >= ERROR_FROM) {
    return 'danger';
  }
  return status >= SUCCESS_FROM && status < REDIRECT_FROM
    ? 'success'
    : 'neutral';
}

const optionsOf = <T extends string>(
  values: readonly T[],
  label: (value: T) => string = (value) => value,
): SelectOption<T>[] => values.map((value) => ({ value, label: label(value) }));

export const METHOD_OPTIONS = optionsOf(ApiMethod.options, (method) =>
  method.toUpperCase(),
);
export const STATUS_OPTIONS = optionsOf(ApiStatus.options);
export const AUTH_OPTIONS = optionsOf(
  ApiAuth.options,
  (auth) => `auth ${auth}`,
);
export const PARAM_IN_OPTIONS = optionsOf(ApiParamIn.options);
export const SCHEMA_KIND_OPTIONS = optionsOf(ApiSchemaKind.options);

/** 칸마다 받는 모양. 어긋난 값을 적으면 칸 아래에 보인다 */
export const RULE = {
  path: '/로 시작하고 빈칸 · # | [ ] 없이 적습니다.',
  schemaName: '대문자로 시작하는 영문 · 숫자로 적습니다(예: SavedPosting).',
  errorCode: '대문자 · 숫자 · _로 적습니다(예: SAVE_LIMIT_EXCEEDED).',
  httpStatus: '100부터 599까지 적습니다.',
  identifier: '빈칸 · # | [ ] 없이 적습니다.',
} as const;

export const DUPLICATE_TEXT = '같은 이름이 이미 있습니다.';
const MISSING_TEXT = '팀원이 지운 항목입니다.';

/** 거부된 이유. 받아들였으면 undefined */
export function editError(
  edit: FixedDocEdit,
  rule: string,
): string | undefined {
  if (edit.ok) {
    return undefined;
  }
  if ('existing' in edit) {
    return DUPLICATE_TEXT;
  }
  return 'fields' in edit ? rule : MISSING_TEXT;
}
