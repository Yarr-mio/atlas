import {
  ApiItemType,
  ApiSchemaKind,
  DEFAULT_CONTENT_TYPE,
  REF_LIST_TYPE,
  SetCellPrefix,
} from '@polaris/schema';
import {
  apiEndpointName,
  type ApiEndpointView,
  type ApiFieldView,
  type ApiSchemaView,
  type ApiSpecView,
} from './api-spec-view.ts';
import type { ItemValue } from './structure.ts';

/** 공용 스키마를 가리키는 칸. 견줄 때는 id 대신 이름을 담는다 */
export const SCHEMA_REF_CELLS: ReadonlySet<string> = new Set([
  'requestSchema',
  'schema',
  'ref',
]);

/** 공용 스키마를 고른 필드의 타입 칸(배열이 아닐 때) */
export const REF_TYPE = 'object';
const ENUM_TEXT = 'string';
const ENUM_INTEGER = 'integer';

/**
 * 견주기 · 가져오기에 쓰는 API 명세 항목 하나. 참조는 이름으로 담아 파일과 문서가 같은 모양이 된다.
 * undefined인 칸 · 없는 members · 없는 children은 "파일이 말하지 않은 것"이라 문서의 값을 그대로 둔다
 */
export interface SpecNode {
  readonly type: ApiItemType;
  /** 부모 안에서 항목을 맞추는 이름(CM-9 자연 키): `POST /saves`, 스키마 이름, `query:page`, `201` */
  readonly key: string;
  /** 문서에서 읽은 항목만 있다 */
  readonly id?: string;
  readonly cells: Readonly<Record<string, ItemValue | undefined>>;
  /** 고르기 칸: 머리말 → 고른 값(에러 코드는 이름) */
  readonly members?: Readonly<
    Partial<Record<SetCellPrefix, readonly string[]>>
  >;
  readonly children?: Readonly<
    Partial<Record<ApiItemType, readonly SpecNode[]>>
  >;
}

/** 최상위 항목들. 없는 종류는 파일이 말하지 않은 것 */
export interface SpecNodes {
  readonly endpoint?: readonly SpecNode[];
  readonly schema?: readonly SpecNode[];
  readonly error_code?: readonly SpecNode[];
}

export const paramKey = (place: string, name: string) => `${place}:${name}`;

/** 정수로 다시 읽어도 글자가 같은 값만 정수 enum으로 본다(`001`은 글자) */
const isIntegerText = (text: string) =>
  Number.isSafeInteger(Number(text)) && String(Number(text)) === text;

/** enum 스키마의 값 타입. 모두 정수로 적힌 값일 때만 정수 */
export function enumTypeOf(
  values: readonly { readonly name: string; readonly dataType: string }[],
): string {
  return values.length > 0 &&
    values.every(
      ({ name, dataType }) => dataType === ENUM_INTEGER && isIntegerText(name),
    )
    ? ENUM_INTEGER
    : ENUM_TEXT;
}

type NameOf = (id: string | null) => string | null;

function fieldNode(
  { id, name, dataType, ref, required, nullable, description }: ApiFieldView,
  schemaName: NameOf,
): SpecNode {
  const refName = schemaName(ref);
  return {
    type: ApiItemType.enum.field,
    key: name,
    id,
    cells: {
      name,
      dataType:
        refName === null || dataType === REF_LIST_TYPE ? dataType : REF_TYPE,
      ref: refName,
      required,
      nullable,
      description,
    },
  };
}

function schemaNode(schema: ApiSchemaView, schemaName: NameOf): SpecNode {
  const { id, name, kind, description, fields } = schema;
  const isEnum = kind === ApiSchemaKind.enum.enum;
  const dataType = enumTypeOf(fields);
  return {
    type: ApiItemType.enum.schema,
    key: name,
    id,
    cells: { name, kind, description },
    children: {
      field: fields.map((field) => {
        const node = fieldNode(field, schemaName);
        return isEnum ? { ...node, cells: { ...node.cells, dataType } } : node;
      }),
    },
  };
}

function endpointNode(
  endpoint: ApiEndpointView,
  schemaName: NameOf,
  errorName: (id: string) => string | undefined,
): SpecNode {
  const fieldNodes = (fields: readonly ApiFieldView[]) =>
    fields.map((field) => fieldNode(field, schemaName));
  return {
    type: ApiItemType.enum.endpoint,
    key: apiEndpointName(endpoint),
    id: endpoint.id,
    cells: {
      method: endpoint.method,
      path: endpoint.path,
      summary: endpoint.summary,
      description: endpoint.description,
      repoAlias: endpoint.repoAlias,
      status: endpoint.status,
      auth: endpoint.auth,
      requestContentType: endpoint.requestContentType || DEFAULT_CONTENT_TYPE,
      requestSchema: schemaName(endpoint.requestSchema),
      requestList: endpoint.requestList,
      requestExample: endpoint.requestExample,
    },
    members: {
      [SetCellPrefix.Tag]: endpoint.tags,
      [SetCellPrefix.Error]: endpoint.errors.flatMap(
        (id) => errorName(id) ?? [],
      ),
    },
    children: {
      param: endpoint.params.map(({ id, ...cells }) => ({
        type: ApiItemType.enum.param,
        key: paramKey(cells.in, cells.name),
        id,
        cells,
      })),
      response: endpoint.responses.map(
        ({ id, status, schema, list, example, fields }) => ({
          type: ApiItemType.enum.response,
          key: String(status),
          id,
          cells: { status, schema: schemaName(schema), list, example },
          children: { field: fieldNodes(fields) },
        }),
      ),
      field: fieldNodes(endpoint.requestFields),
    },
  };
}

/** 편집 중인 명세 → 견줄 항목들 */
export function specNodesOf(spec: ApiSpecView): Required<SpecNodes> {
  const schemas = new Map(spec.schemas.map(({ id, name }) => [id, name]));
  const errors = new Map(spec.errorCodes.map(({ id, code }) => [id, code]));
  const schemaName: NameOf = (id) =>
    id === null ? null : (schemas.get(id) ?? null);
  return {
    endpoint: spec.endpoints.map((endpoint) =>
      endpointNode(endpoint, schemaName, (id) => errors.get(id)),
    ),
    schema: spec.schemas.map((schema) => schemaNode(schema, schemaName)),
    error_code: spec.errorCodes.map(
      ({ id, code, httpStatus, message, handling }) => ({
        type: ApiItemType.enum.error_code,
        key: code,
        id,
        cells: { code, httpStatus, message, handling },
      }),
    ),
  };
}
