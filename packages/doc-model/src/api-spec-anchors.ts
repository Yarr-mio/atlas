import { FixedDocItemKind } from '@polaris/schema';
import {
  type ApiEndpointView,
  type ApiErrorCodeView,
  type ApiSchemaView,
  apiSpecOf,
} from './api-spec-view.ts';
import { byId, type FixedAnchor, omitCells } from './fixed-doc-anchor.ts';
import type { FixedDocItems } from './fixed-doc-items.ts';

/** 분류 · 예시는 계약이 아니다. 바뀌어도 "연결된 API가 바뀜"을 띄우지 않는다 */
const NOT_CONTRACT = [
  'tags',
  'repoAlias',
  'requestExample',
  'responseExamples',
];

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
    contract: omitCells(cells, NOT_CONTRACT),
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
    contract: cells,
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
    contract: cells,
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
