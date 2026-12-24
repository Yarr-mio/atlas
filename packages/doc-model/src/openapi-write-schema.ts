import { ApiSchemaKind, REF_LIST_TYPE } from '@polaris/schema';
import { enumTypeOf } from './api-spec-nodes.ts';
import type {
  ApiErrorCodeView,
  ApiFieldView,
  ApiSchemaView,
} from './api-spec-view.ts';
import type { JsonObject } from './openapi-context.ts';
import { Extension, JsonType, schemaOfType } from './openapi-types.ts';

/** 비어 있는 칸은 파일에 적지 않는다 */
export function filled(cells: JsonObject): JsonObject {
  return Object.fromEntries(
    Object.entries(cells).filter(
      ([, value]) => value !== undefined && value !== '' && value !== null,
    ),
  );
}

/** 이름이 겹친 항목은 먼저 만든 것만 담는다. 이름이 `__proto__`여도 값으로 남는다 */
export function byName<T>(
  items: readonly T[],
  nameOf: (item: T) => string,
  write: (item: T) => unknown,
): JsonObject {
  const entries = new Map<string, unknown>();
  for (const item of items) {
    const name = nameOf(item);
    if (!entries.has(name)) {
      entries.set(name, write(item));
    }
  }
  return Object.fromEntries(entries);
}

/** 참조를 이름으로 푸는 표 */
export interface Names {
  readonly schemas: ReadonlyMap<string, string>;
  /** 에러 코드 id → 코드와, 에러 코드 표에서의 순서 */
  readonly errors: ReadonlyMap<
    string,
    { readonly error: ApiErrorCodeView; readonly order: number }
  >;
  readonly errorBody: string | undefined;
}

export const refTo = (name: string) => ({
  $ref: `#/components/schemas/${name}`,
});

function fieldSchema(
  { dataType, ref, nullable }: ApiFieldView,
  { schemas }: Names,
): JsonObject {
  const name = ref === null ? undefined : schemas.get(ref);
  if (name === undefined) {
    return schemaOfType(dataType, nullable);
  }
  if (dataType === REF_LIST_TYPE) {
    return { ...schemaOfType(REF_LIST_TYPE, nullable), items: refTo(name) };
  }
  return nullable
    ? { anyOf: [refTo(name), { type: JsonType.Null }] }
    : refTo(name);
}

export function objectSchema(
  fields: readonly ApiFieldView[],
  names: Names,
): JsonObject {
  const required = fields.filter((field) => field.required);
  return {
    type: JsonType.Object,
    properties: byName(
      fields,
      ({ name }) => name,
      (field) => ({
        ...fieldSchema(field, names),
        ...filled({ description: field.description }),
      }),
    ),
    ...(required.length > 0
      ? { required: [...new Set(required.map(({ name }) => name))] }
      : {}),
  };
}

function enumSchema(fields: readonly ApiFieldView[]): JsonObject {
  const type = enumTypeOf(fields);
  const values = [...new Set(fields.map(({ name }) => name))];
  const described = fields.filter(({ description }) => description !== '');
  return {
    type,
    enum: type === JsonType.Integer ? values.map(Number) : values,
    ...(described.length > 0
      ? {
          [Extension.EnumDescriptions]: byName(
            described,
            ({ name }) => name,
            ({ description }) => description,
          ),
        }
      : {}),
  };
}

export function componentSchema(
  schema: ApiSchemaView,
  names: Names,
): JsonObject {
  const { kind, description, fields } = schema;
  return {
    ...(kind === ApiSchemaKind.enum.enum
      ? enumSchema(fields)
      : objectSchema(fields, names)),
    ...filled({ description }),
  };
}
