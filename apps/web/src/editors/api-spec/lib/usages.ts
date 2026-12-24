import type {
  ApiEndpointView,
  ApiFieldView,
  ApiSchemaView,
  ApiSpecView,
} from '@polaris/doc-model';

const REQUEST = '요청';
const LIST = ' (배열)';

export interface EndpointUsage {
  readonly endpoint: ApiEndpointView;
  /** `요청` · `201 응답` · `200 응답 (배열)` · `요청 필드 memo` */
  readonly places: readonly string[];
}

export interface SchemaUsage {
  readonly endpoints: readonly EndpointUsage[];
  /** 이 스키마를 필드 타입으로 쓰는 다른 공용 스키마 */
  readonly schemas: readonly {
    readonly schema: ApiSchemaView;
    readonly places: readonly string[];
  }[];
  readonly count: number;
}

const fieldPlaces = (
  fields: readonly ApiFieldView[],
  schemaId: string,
  prefix = '',
) =>
  fields
    .filter(({ ref }) => ref === schemaId)
    .map(({ name }) => `${prefix}필드 ${name}`);

const listed = (place: string, list: boolean) =>
  list ? `${place}${LIST}` : place;

function placesIn(endpoint: ApiEndpointView, schemaId: string): string[] {
  const { requestSchema, requestList, requestFields, responses } = endpoint;
  return [
    ...(requestSchema === schemaId ? [listed(REQUEST, requestList)] : []),
    ...fieldPlaces(requestFields, schemaId, `${REQUEST} `),
    ...responses.flatMap(({ status, schema, list, fields }) => {
      const place = `${status} 응답`;
      return [
        ...(schema === schemaId ? [listed(place, list)] : []),
        ...fieldPlaces(fields, schemaId, `${place} `),
      ];
    }),
  ];
}

/** 공용 스키마를 쓰는 곳(D12-2). 자기 필드가 자기를 가리키는 것은 세지 않는다 */
export function schemaUsage(
  { endpoints, schemas }: ApiSpecView,
  schemaId: string,
): SchemaUsage {
  const inEndpoints = endpoints
    .map((endpoint) => ({ endpoint, places: placesIn(endpoint, schemaId) }))
    .filter(({ places }) => places.length > 0);
  const inSchemas = schemas
    .filter(({ id }) => id !== schemaId)
    .map((schema) => ({
      schema,
      places: fieldPlaces(schema.fields, schemaId),
    }))
    .filter(({ places }) => places.length > 0);
  return {
    endpoints: inEndpoints,
    schemas: inSchemas,
    count: inEndpoints.length + inSchemas.length,
  };
}

/** 에러 코드 id → 그 코드를 고른 엔드포인트(D12-3) */
export function errorCodeUsages(
  endpoints: readonly ApiEndpointView[],
): ReadonlyMap<string, readonly ApiEndpointView[]> {
  const usages = new Map<string, ApiEndpointView[]>();
  for (const endpoint of endpoints) {
    for (const code of endpoint.errors) {
      const users = usages.get(code) ?? [];
      users.push(endpoint);
      usages.set(code, users);
    }
  }
  return usages;
}
