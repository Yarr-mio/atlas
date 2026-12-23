import {
  EndpointCells,
  ErrorCodeCells,
  FixedDocItemKind,
  ParamCells,
  ResponseCells,
} from '@polaris/schema';
import {
  type ApiEndpointView,
  type ApiErrorCodeView,
  type ApiSchemaView,
  apiSpecOf,
} from './api-spec-view.ts';
import {
  fieldRefsOf,
  fieldsContract,
  schemaContract,
  schemaDigests,
} from './api-schema-contract.ts';
import {
  byId,
  type ContractDigest,
  contractById,
  contractCells,
  type FixedAnchor,
} from './fixed-doc-anchor.ts';
import type { FixedDocItems } from './fixed-doc-items.ts';

/** 분류 · 예시 · 설명 글은 계약이 아니다. 바뀌어도 "연결된 API가 바뀜"을 띄우지 않는다 */
const ENDPOINT_NOT_CONTRACT = [
  'tags',
  'repoAlias',
  'requestExample',
  'summary',
  'description',
];
const RESPONSE_NOT_CONTRACT = ['example'];
const ERROR_NOT_CONTRACT = ['message', 'handling'];
const LINE_NOT_CONTRACT = ['description'];

function errorContract({
  id: _id,
  deleted: _deleted,
  ...cells
}: ApiErrorCodeView) {
  return contractCells(ErrorCodeCells, cells, ERROR_NOT_CONTRACT);
}

type ContractById = ReadonlyMap<string, Readonly<Record<string, unknown>>>;

/** 엔드포인트가 가리키는 공용 스키마의 해시 · 에러 코드의 계약 */
interface SharedContracts {
  readonly schemas: ReadonlyMap<string, string>;
  readonly errors: ContractById;
}

/** 엔드포인트가 바로 가리키는 공용 스키마 */
function schemaRefsOf({
  requestSchema,
  requestFields,
  responses,
}: ApiEndpointView): string[] {
  return [
    ...(requestSchema === null ? [] : [requestSchema]),
    ...fieldRefsOf(requestFields),
    ...responses.flatMap(({ schema, fields }) => [
      ...(schema === null ? [] : [schema]),
      ...fieldRefsOf(fields),
    ]),
  ];
}

/** 가리키는 공용 스키마의 해시와 에러 코드의 계약까지 담는다. 응답 스키마의 필드가 바뀌면 엔드포인트가 바뀐 것이다(AC-CD-19) */
function endpointContract(endpoint: ApiEndpointView, shared: SharedContracts) {
  const {
    id: _id,
    deleted: _deleted,
    name: _name,
    params,
    requestFields,
    responses,
    errors,
    ...cells
  } = endpoint;
  const contract = {
    ...cells,
    errors: Object.fromEntries(
      errors.map((id) => [id, shared.errors.get(id) ?? {}]),
    ),
    schemas: Object.fromEntries(
      schemaRefsOf(endpoint).map((id) => [id, shared.schemas.get(id) ?? '']),
    ),
    params: contractById(ParamCells, params, LINE_NOT_CONTRACT),
    requestFields: fieldsContract(requestFields),
    responses: Object.fromEntries(
      responses.map(({ id, fields, ...response }) => [
        id,
        contractCells(
          ResponseCells,
          { ...response, fields: fieldsContract(fields) },
          RESPONSE_NOT_CONTRACT,
        ),
      ]),
    ),
  };
  return contractCells(EndpointCells, contract, ENDPOINT_NOT_CONTRACT);
}

function endpointAnchor(
  endpoint: ApiEndpointView,
  sharedOf: (digest: ContractDigest) => SharedContracts,
): FixedAnchor {
  const { id, deleted, name, params, requestFields, responses, ...rest } =
    endpoint;
  const cells = {
    ...rest,
    params: byId(params),
    requestFields: byId(requestFields),
    responses: byId(
      responses.map(({ example: _example, fields, ...response }) => ({
        ...response,
        fields: byId(fields),
      })),
    ),
    responseExamples: byId(
      responses.map(({ id: responseId, example }) => ({
        id: responseId,
        example,
      })),
    ),
  };
  return {
    itemKey: id,
    kind: FixedDocItemKind.enum.endpoint,
    name,
    deleted,
    cells,
    contract: (digest) => endpointContract(endpoint, sharedOf(digest)),
  };
}

function schemaAnchor(schema: ApiSchemaView): FixedAnchor {
  const { id, deleted, fields, ...rest } = schema;
  const cells = { ...rest, fields: byId(fields) };
  return {
    itemKey: id,
    kind: FixedDocItemKind.enum.api_schema,
    name: rest.name,
    deleted,
    cells,
    contract: () => schemaContract(schema),
  };
}

function errorCodeAnchor(error: ApiErrorCodeView): FixedAnchor {
  const { id, deleted, ...cells } = error;
  return {
    itemKey: id,
    kind: FixedDocItemKind.enum.error_code,
    name: cells.code,
    deleted,
    cells,
    contract: () => errorContract(error),
  };
}

/** 엔드포인트 · 공용 스키마 · 에러 코드. 매개변수 · 응답 · 필드는 부모의 칸이다 */
export function apiSpecAnchors(items: FixedDocItems): FixedAnchor[] {
  const { endpoints, schemas, errorCodes } = apiSpecOf(items);
  let shared: SharedContracts | null = null;
  const sharedOf = (digest: ContractDigest) =>
    (shared ??= {
      schemas: schemaDigests(schemas, digest),
      errors: new Map(
        errorCodes.map((error) => [error.id, errorContract(error)]),
      ),
    });
  return [
    ...endpoints.map((endpoint) => endpointAnchor(endpoint, sharedOf)),
    ...schemas.map(schemaAnchor),
    ...errorCodes.map(errorCodeAnchor),
  ];
}
