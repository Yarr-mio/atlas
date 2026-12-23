import {
  ApiSchemaCells,
  EndpointCells,
  ErrorCodeCells,
  FieldCells,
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
  byId,
  contractById,
  contractCells,
  type FixedAnchor,
} from './fixed-doc-anchor.ts';
import type { FixedDocItems } from './fixed-doc-items.ts';

/** 분류 · 예시는 계약이 아니다. 바뀌어도 "연결된 API가 바뀜"을 띄우지 않는다 */
const NOT_CONTRACT = ['tags', 'repoAlias', 'requestExample'];
const RESPONSE_NOT_CONTRACT = ['example'];

function endpointContract({
  id: _id,
  deleted: _deleted,
  name: _name,
  params,
  requestFields,
  responses,
  ...cells
}: ApiEndpointView) {
  const contract = {
    ...cells,
    params: contractById(ParamCells, params),
    requestFields: contractById(FieldCells, requestFields),
    responses: Object.fromEntries(
      responses.map(({ id, fields, ...response }) => [
        id,
        contractCells(
          ResponseCells,
          { ...response, fields: contractById(FieldCells, fields) },
          RESPONSE_NOT_CONTRACT,
        ),
      ]),
    ),
  };
  return contractCells(EndpointCells, contract, NOT_CONTRACT);
}

function endpointAnchor(endpoint: ApiEndpointView): FixedAnchor {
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
    contract: endpointContract(endpoint),
  };
}

function schemaAnchor({
  id,
  deleted,
  fields,
  ...rest
}: ApiSchemaView): FixedAnchor {
  const cells = { ...rest, fields: byId(fields) };
  return {
    itemKey: id,
    kind: FixedDocItemKind.enum.api_schema,
    name: rest.name,
    deleted,
    cells,
    contract: contractCells(ApiSchemaCells, {
      ...rest,
      fields: contractById(FieldCells, fields),
    }),
  };
}

function errorCodeAnchor({
  id,
  deleted,
  ...cells
}: ApiErrorCodeView): FixedAnchor {
  return {
    itemKey: id,
    kind: FixedDocItemKind.enum.error_code,
    name: cells.code,
    deleted,
    cells,
    contract: contractCells(ErrorCodeCells, cells),
  };
}

/** 엔드포인트 · 공용 스키마 · 에러 코드. 매개변수 · 응답 · 필드는 부모의 칸이다 */
export function apiSpecAnchors(items: FixedDocItems): FixedAnchor[] {
  const { endpoints, schemas, errorCodes } = apiSpecOf(items);
  return [
    ...endpoints.map(endpointAnchor),
    ...schemas.map(schemaAnchor),
    ...errorCodes.map(errorCodeAnchor),
  ];
}
