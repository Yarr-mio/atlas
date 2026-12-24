import { ApiAuth, ApiMethod } from '@polaris/schema';
import { Extension } from './openapi-types.ts';

/**
 * 가져올 때 읽는 칸. 여기 없는 칸은 모두 "담는 자리가 없는 칸"으로 알린다.
 * 읽는 칸을 더하면 여기에도 더한다. 제목 · 버전(info)은 어느 파일에나 있고 문서 이름과 겹쳐 알리지 않는다
 */
const keys = (...names: readonly string[]): ReadonlySet<string> =>
  new Set(names);

export const ReadKeys = {
  root: keys(
    'openapi',
    'info',
    'paths',
    'components',
    'security',
    Extension.Format,
  ),
  info: keys('title', 'version'),
  /** 매개변수 · 응답 · 본문 · 예시는 `$ref`로 쓰인 자리에서 읽는다 */
  components: keys(
    'schemas',
    'parameters',
    'responses',
    'requestBodies',
    'examples',
    'pathItems',
    'securitySchemes',
    Extension.ErrorCodes,
  ),
  securitySchemes: keys(...ApiAuth.options),
  pathItem: keys('parameters', '$ref', ...ApiMethod.options),
  operation: keys(
    'tags',
    'summary',
    'description',
    'deprecated',
    'security',
    'parameters',
    'requestBody',
    'responses',
    Extension.Status,
    Extension.Repo,
    Extension.Errors,
  ),
  param: keys(
    'name',
    'in',
    'content',
    'schema',
    'description',
    'required',
    Extension.Required,
  ),
  requestBody: keys('content'),
  media: keys('schema', 'example', 'examples'),
  response: keys('description', 'headers', 'content', Extension.Generated),
  errorCode: keys('httpStatus', 'message', 'handling'),
  schema: keys(
    '$ref',
    'type',
    'format',
    'items',
    'properties',
    'required',
    'additionalProperties',
    'anyOf',
    'oneOf',
    'allOf',
    'description',
    Extension.Type,
    Extension.Nullable,
    Extension.EnumDescriptions,
  ),
} as const;

/** 표에 담을 칸이 없는 제한 */
export const CONSTRAINT_KEYS = [
  'pattern',
  'minLength',
  'maxLength',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minItems',
  'maxItems',
  'uniqueItems',
  'minProperties',
  'maxProperties',
  'default',
  'const',
  'enum',
] as const;

export const SCHEMA_KEYS: ReadonlySet<string> = new Set([
  ...ReadKeys.schema,
  ...CONSTRAINT_KEYS,
]);
