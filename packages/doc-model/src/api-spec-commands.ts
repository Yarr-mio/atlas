import {
  ApiItemType,
  ApiSchemaCells,
  EndpointCells,
  ErrorCodeCells,
  FieldCells,
  ParamCells,
  ResponseCells,
  SetCellPrefix,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { fixedItemCommands, setFixedMember } from './fixed-doc-commands.ts';
import { apiEndpointName } from './api-spec-view.ts';

const { endpoint, schema, error_code, param, response, field } =
  ApiItemType.enum;

const endpoints = fixedItemCommands({
  type: endpoint,
  cells: EndpointCells,
  nameOf: apiEndpointName,
});
const schemas = fixedItemCommands({
  type: schema,
  cells: ApiSchemaCells,
  nameOf: ({ name }) => name,
});
const errorCodes = fixedItemCommands({
  type: error_code,
  cells: ErrorCodeCells,
  nameOf: ({ code }) => code,
});
const params = fixedItemCommands({
  type: param,
  cells: ParamCells,
  parents: [endpoint],
});
const responses = fixedItemCommands({
  type: response,
  cells: ResponseCells,
  parents: [endpoint],
});
const fields = fixedItemCommands({
  type: field,
  cells: FieldCells,
  parents: [schema, endpoint, response],
});

/** 같은 `METHOD path`가 있으면 거부한다(AC-CM-03) */
export const addApiEndpoint = endpoints.add;
export const updateApiEndpoint = endpoints.update;
export const addApiSchema = schemas.add;
export const updateApiSchema = schemas.update;
export const addApiErrorCode = errorCodes.add;
export const updateApiErrorCode = errorCodes.update;
export const addApiParam = params.add;
export const updateApiParam = params.update;
export const addApiResponse = responses.add;
export const updateApiResponse = responses.update;
/** parent가 엔드포인트면 요청 본문, 응답이면 그 응답 본문의 필드 */
export const addApiField = fields.add;
export const updateApiField = fields.update;

export function setApiEndpointTag(
  doc: Y.Doc,
  id: string,
  { tag, on }: { tag: string; on: boolean },
  origin?: unknown,
): boolean {
  const member = { prefix: SetCellPrefix.Tag, value: tag.trim(), on };
  return setFixedMember(doc, id, member, origin);
}

/** 에러 응답은 에러 코드 항목을 고른다(직접 입력 없음) */
export function setApiEndpointError(
  doc: Y.Doc,
  id: string,
  { errorCode, on }: { errorCode: string; on: boolean },
  origin?: unknown,
): boolean {
  const member = { prefix: SetCellPrefix.Error, value: errorCode, on };
  return setFixedMember(doc, id, member, origin);
}
