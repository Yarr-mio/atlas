import {
  ApiAuth,
  ApiParamIn,
  ApiStatus,
  DEFAULT_CONTENT_TYPE,
} from '@polaris/schema';
import type {
  ApiEndpointView,
  ApiErrorCodeView,
  ApiFieldView,
  ApiParamView,
  ApiSpecView,
} from './api-spec-view.ts';
import type { JsonObject } from './openapi-context.ts';
import { exampleValue } from './openapi-example.ts';
import { responseDescription } from './openapi-body.ts';
import {
  Extension,
  FORMAT_VERSION,
  JsonType,
  schemaOfType,
} from './openapi-types.ts';
import {
  byName,
  componentSchema,
  filled,
  type Names,
  objectSchema,
  refTo,
} from './openapi-write-schema.ts';

const OPENAPI_VERSION = '3.1.0';
const INFO_VERSION = '1.0.0';
/** 에러 응답 본문의 공용 스키마(공통 문서 설계 1절). 문서에 있을 때만 가리킨다 */
export const ERROR_BODY_SCHEMA = 'ErrorBody';

const SECURITY: Readonly<Record<ApiAuth, readonly JsonObject[]>> = {
  none: [],
  user: [{ [ApiAuth.enum.user]: [] }],
  admin: [{ [ApiAuth.enum.admin]: [] }],
};
const BEARER = { type: 'http', scheme: 'bearer' };

function groupBy<T, K>(
  items: readonly T[],
  keyOf: (item: T) => K,
): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const group = groups.get(keyOf(item)) ?? [];
    group.push(item);
    groups.set(keyOf(item), group);
  }
  return groups;
}

interface Body {
  readonly schema: string | null;
  readonly list: boolean;
  readonly fields: readonly ApiFieldView[];
  readonly example: string;
}

/** 본문 하나의 media type. 적을 것이 없으면 null */
function mediaOf(body: Body, names: Names): JsonObject | null {
  const name =
    body.schema === null ? undefined : names.schemas.get(body.schema);
  const inline =
    body.fields.length === 0 ? undefined : objectSchema(body.fields, names);
  const shape = name === undefined ? inline : refTo(name);
  const listed = shape
    ? { type: JsonType.Array, items: shape }
    : { type: JsonType.Array };
  const schema = body.list ? listed : shape;
  if (schema === undefined && body.example === '') {
    return null;
  }
  return {
    ...(schema ? { schema } : {}),
    ...(body.example === '' ? {} : { example: exampleValue(body.example) }),
  };
}

function writeParam(param: ApiParamView): JsonObject {
  const { name, required, description, dataType } = param;
  const isPath = param.in === ApiParamIn.enum.path;
  return {
    name,
    in: param.in,
    // 경로 매개변수는 OpenAPI가 늘 필수로 적게 한다
    ...(required || isPath ? { required: true } : {}),
    ...(isPath && !required ? { [Extension.Required]: false } : {}),
    ...filled({ description }),
    schema: schemaOfType(dataType, false),
  };
}

function requestBody(
  endpoint: ApiEndpointView,
  names: Names,
): JsonObject | undefined {
  const contentType = endpoint.requestContentType || DEFAULT_CONTENT_TYPE;
  const media = mediaOf(
    {
      schema: endpoint.requestSchema,
      list: endpoint.requestList,
      fields: endpoint.requestFields,
      example: endpoint.requestExample,
    },
    names,
  );
  return media === null && contentType === DEFAULT_CONTENT_TYPE
    ? undefined
    : { content: { [contentType]: media ?? {} } };
}

/** 고른 에러 코드들. 표의 순서라 몇 번을 내보내도 파일이 같다 */
const chosenErrors = ({ errors }: ApiEndpointView, names: Names) =>
  errors
    .flatMap((id) => names.errors.get(id) ?? [])
    .sort((a, b) => a.order - b.order)
    .map(({ error }) => error);

/** 고른 에러 코드로 만든 응답. 같은 상태를 이미 적었으면 만들지 않는다 */
function errorResponses(
  errors: readonly ApiErrorCodeView[],
  { errorBody }: Names,
): JsonObject {
  const byStatus = groupBy(errors, ({ httpStatus }) => httpStatus);
  return Object.fromEntries(
    [...byStatus].map(([status, codes]) => [
      status,
      {
        [Extension.Generated]: true,
        description: codes
          .map(({ code, message }) =>
            message === '' ? code : `${code}: ${message}`,
          )
          .join('\n'),
        ...(errorBody === undefined
          ? {}
          : {
              content: {
                [DEFAULT_CONTENT_TYPE]: { schema: refTo(errorBody) },
              },
            }),
      },
    ]),
  );
}

function writeResponses(endpoint: ApiEndpointView, names: Names): JsonObject {
  const errors = chosenErrors(endpoint, names);
  const own = byName(
    endpoint.responses,
    ({ status }) => String(status),
    (response) => {
      const media = mediaOf(response, names);
      return {
        description: responseDescription(response.status),
        ...(media ? { content: { [DEFAULT_CONTENT_TYPE]: media } } : {}),
      };
    },
  );
  return { ...errorResponses(errors, names), ...own };
}

function writeOperation(endpoint: ApiEndpointView, names: Names): JsonObject {
  const { tags, summary, description, status, auth, repoAlias } = endpoint;
  const errors = chosenErrors(endpoint, names).map(({ code }) => code);
  const isDeprecated = status === ApiStatus.enum.deprecated;
  return filled({
    tags: tags.length > 0 ? tags : undefined,
    summary,
    description,
    deprecated: isDeprecated ? true : undefined,
    [Extension.Status]: isDeprecated ? undefined : status,
    [Extension.Repo]: repoAlias,
    security: SECURITY[auth],
    parameters:
      endpoint.params.length > 0 ? endpoint.params.map(writeParam) : undefined,
    requestBody: requestBody(endpoint, names),
    responses: writeResponses(endpoint, names),
    [Extension.Errors]: errors.length > 0 ? errors : undefined,
  });
}

function writePaths(
  endpoints: readonly ApiEndpointView[],
  names: Names,
): JsonObject {
  return Object.fromEntries(
    [...groupBy(endpoints, ({ path }) => path)].map(([path, group]) => [
      path,
      byName(
        group,
        ({ method }) => method,
        (endpoint) => writeOperation(endpoint, names),
      ),
    ]),
  );
}

/** 쓰는 인증만 적는다 */
function securitySchemes(endpoints: readonly ApiEndpointView[]): JsonObject {
  const used = new Set(endpoints.map(({ auth }) => auth));
  used.delete(ApiAuth.enum.none);
  return used.size === 0
    ? {}
    : {
        securitySchemes: Object.fromEntries(
          [...used].map((auth) => [auth, BEARER]),
        ),
      };
}

/**
 * API 명세 → OpenAPI 3.1 문서. 표준에 없는 것(상태 · 레포 · 에러 코드)은 `x-polaris-*` 칸에 담아,
 * 다시 가져오면 바뀌는 것이 없다. 이름이 겹친 항목은 먼저 만든 것만 담긴다
 */
export function writeOpenApi(
  { endpoints, schemas, errorCodes }: ApiSpecView,
  title: string,
): JsonObject {
  const names: Names = {
    schemas: new Map(schemas.map(({ id, name }) => [id, name])),
    errors: new Map(
      errorCodes.map((error, order) => [error.id, { error, order }]),
    ),
    errorBody: schemas.find(({ name }) => name === ERROR_BODY_SCHEMA)?.name,
  };
  return {
    openapi: OPENAPI_VERSION,
    info: { title, version: INFO_VERSION },
    [Extension.Format]: FORMAT_VERSION,
    paths: writePaths(endpoints, names),
    components: {
      schemas: byName(
        schemas,
        ({ name }) => name,
        (schema) => componentSchema(schema, names),
      ),
      ...securitySchemes(endpoints),
      [Extension.ErrorCodes]: byName(
        errorCodes,
        ({ code }) => code,
        ({ httpStatus, message, handling }) => ({
          httpStatus,
          ...filled({ message, handling }),
        }),
      ),
    },
  };
}
