import { REF_LIST_TYPE } from '@polaris/schema';
import { REF_TYPE } from './api-spec-nodes.ts';
import { type JsonObject, own, textOf } from './openapi-context.ts';

/** 우리 문서에만 있는 값을 담는 확장 칸. 다른 도구는 무시한다 */
export const Extension = {
  Format: 'x-polaris-format',
  ErrorCodes: 'x-polaris-error-codes',
  Errors: 'x-polaris-errors',
  Status: 'x-polaris-status',
  Repo: 'x-polaris-repo',
  /** 에러 코드에서 만든 응답이라 가져올 때 건너뛴다 */
  Generated: 'x-polaris-generated',
  Type: 'x-polaris-type',
  Nullable: 'x-polaris-nullable',
  Required: 'x-polaris-required',
  EnumDescriptions: 'x-polaris-enum-descriptions',
} as const;
export const FORMAT_VERSION = 1;

export const JsonType = {
  String: 'string',
  Integer: 'integer',
  Number: 'number',
  Boolean: 'boolean',
  Object: 'object',
  Array: 'array',
  Null: 'null',
} as const;

const ANY = 'any';
const DATE_TIME = 'date-time';
const DATE_TIME_TEXT = 'datetime';
export const LIST_SUFFIX = '[]';

/** 타입 칸의 글 → JSON Schema. 화면의 타입 고르기 목록이기도 하다 */
const SCHEMA_OF_TYPE: Readonly<Record<string, JsonObject>> = {
  string: { type: JsonType.String },
  integer: { type: JsonType.Integer },
  number: { type: JsonType.Number },
  boolean: { type: JsonType.Boolean },
  [DATE_TIME_TEXT]: { type: JsonType.String, format: DATE_TIME },
  date: { type: JsonType.String, format: 'date' },
  time: { type: JsonType.String, format: 'time' },
  uuid: { type: JsonType.String, format: 'uuid' },
  email: { type: JsonType.String, format: 'email' },
  uri: { type: JsonType.String, format: 'uri' },
  binary: { type: JsonType.String, format: 'binary' },
  int32: { type: JsonType.Integer, format: 'int32' },
  int64: { type: JsonType.Integer, format: 'int64' },
  float: { type: JsonType.Number, format: 'float' },
  double: { type: JsonType.Number, format: 'double' },
  [REF_TYPE]: { type: JsonType.Object },
  [REF_LIST_TYPE]: { type: JsonType.Array },
  [ANY]: {},
};

/** 자주 쓰는 타입(타입 칸의 고르기 목록) */
export const API_DATA_TYPES: readonly string[] = [
  'string',
  'integer',
  'number',
  'boolean',
  DATE_TIME_TEXT,
  'date',
  'uuid',
  REF_TYPE,
];

const TYPE_OF_SCHEMA = new Map(
  Object.entries(SCHEMA_OF_TYPE).map(([text, { type, format }]) => [
    `${String(type)}:${String(format)}`,
    text,
  ]),
);

/** `type` · `format`만 본 타입 글. 모르는 형식은 type만 남고 known이 거짓이다 */
export function scalarType(
  type: string | undefined,
  format: string | undefined,
): { text: string; known: boolean } {
  const exact = TYPE_OF_SCHEMA.get(`${String(type)}:${String(format)}`);
  return {
    text: exact ?? TYPE_OF_SCHEMA.get(`${String(type)}:undefined`) ?? ANY,
    known: exact !== undefined,
  };
}

const orNull = (type: string) => [type, JsonType.Null];

/** 타입 칸의 글 → JSON Schema. 표준 타입으로 옮길 수 없는 글은 확장 칸에 그대로 담는다 */
export function schemaOfType(text: string, nullable: boolean): JsonObject {
  if (text.endsWith(LIST_SUFFIX) && text !== LIST_SUFFIX) {
    const items = schemaOfType(text.slice(0, -LIST_SUFFIX.length), false);
    return {
      type: nullable ? orNull(JsonType.Array) : JsonType.Array,
      items,
    };
  }
  const schema = own(SCHEMA_OF_TYPE, text) as JsonObject | undefined;
  const type = textOf(schema?.['type']);
  if (schema === undefined || type === undefined) {
    return {
      ...(schema === undefined ? { [Extension.Type]: text } : {}),
      ...(nullable ? { [Extension.Nullable]: true } : {}),
    };
  }
  return nullable ? { ...schema, type: orNull(type) } : schema;
}
