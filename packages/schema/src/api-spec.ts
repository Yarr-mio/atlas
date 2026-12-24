import { z } from 'zod';
import { DocumentContent } from './document.ts';
import {
  FIXED_DOC_EXAMPLE_MAX,
  FIXED_DOC_NAME_MAX,
  fixedDocItem,
  fixedDocItemWithSets,
  IdentifierName,
  ItemRef,
  LongText,
  RepoAliasCell,
  ShortText,
} from './fixed-doc-fields.ts';

/**
 * API 명세 항목 종류(공통 개발 문서 설계 1절). 매개변수 · 응답 · 필드는 부모 항목(`parent`)에 딸린
 * 따로 된 항목이라 두 사람이 다른 줄을 동시에 고쳐도 합쳐진다. anchor는 앞의 셋뿐이다
 */
export const ApiItemType = z.enum([
  'endpoint',
  'schema',
  'error_code',
  'param',
  'response',
  'field',
]);
export type ApiItemType = z.infer<typeof ApiItemType>;

/** HTTP 메서드. 값은 소문자, 화면 · 위키링크에는 대문자(apiEndpointName) */
export const ApiMethod = z.enum([
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
]);
export type ApiMethod = z.infer<typeof ApiMethod>;

export const ApiStatus = z.enum(['draft', 'stable', 'deprecated']);
export type ApiStatus = z.infer<typeof ApiStatus>;

export const ApiAuth = z.enum(['none', 'user', 'admin']);
export type ApiAuth = z.infer<typeof ApiAuth>;

export const ApiSchemaKind = z.enum(['object', 'enum']);
export type ApiSchemaKind = z.infer<typeof ApiSchemaKind>;

export const ApiParamIn = z.enum(['path', 'query', 'header']);
export type ApiParamIn = z.infer<typeof ApiParamIn>;

export const DEFAULT_CONTENT_TYPE = 'application/json';
const HTTP_STATUS_MIN = 100;
const HTTP_STATUS_MAX = 599;
const PATH = /^\/[^\s#|[\]]*$/;
const PASCAL_CASE = /^[A-Z][A-Za-z0-9]*$/;
const UPPER_SNAKE = /^[A-Z][A-Z0-9_]*$/;

const HttpStatusCell = z.int().min(HTTP_STATUS_MIN).max(HTTP_STATUS_MAX);
const ExampleCell = z.string().max(FIXED_DOC_EXAMPLE_MAX);

/** 엔드포인트. 태그 · 에러 코드는 고르기 칸(SetCellPrefix), 요청 본문은 공용 스키마 하나 또는 딸린 필드 */
export const EndpointCells = z.object({
  method: ApiMethod,
  path: z.string().trim().max(FIXED_DOC_NAME_MAX).regex(PATH),
  summary: LongText.default(''),
  description: LongText.default(''),
  repoAlias: RepoAliasCell.nullable().default(null),
  status: ApiStatus.default('draft'),
  auth: ApiAuth.default('user'),
  requestContentType: ShortText.default(DEFAULT_CONTENT_TYPE),
  requestSchema: ItemRef.nullable().default(null),
  /** 본문이 그 모양의 배열 */
  requestList: z.boolean().default(false),
  requestExample: ExampleCell.default(''),
});
export type EndpointCells = z.infer<typeof EndpointCells>;

/** 공용 스키마. erdTable은 같은 프로젝트 ERD 문서의 테이블 항목 ID */
export const ApiSchemaCells = z.object({
  name: z.string().trim().max(FIXED_DOC_NAME_MAX).regex(PASCAL_CASE),
  kind: ApiSchemaKind.default('object'),
  description: LongText.default(''),
  erdTable: ItemRef.nullable().default(null),
});
export type ApiSchemaCells = z.infer<typeof ApiSchemaCells>;

export const ErrorCodeCells = z.object({
  code: z.string().trim().max(FIXED_DOC_NAME_MAX).regex(UPPER_SNAKE),
  httpStatus: HttpStatusCell,
  message: LongText.default(''),
  handling: LongText.default(''),
});
export type ErrorCodeCells = z.infer<typeof ErrorCodeCells>;

/** 매개변수. parent는 엔드포인트 */
export const ParamCells = z.object({
  parent: ItemRef,
  in: ApiParamIn.default('query'),
  name: IdentifierName,
  dataType: ShortText.default('string'),
  required: z.boolean().default(false),
  description: LongText.default(''),
});
export type ParamCells = z.infer<typeof ParamCells>;

/** 응답 하나. parent는 엔드포인트, 본문은 공용 스키마 하나 또는 딸린 필드 */
export const ResponseCells = z.object({
  parent: ItemRef,
  status: HttpStatusCell,
  schema: ItemRef.nullable().default(null),
  /** 본문이 그 모양의 배열 */
  list: z.boolean().default(false),
  example: ExampleCell.default(''),
});
export type ResponseCells = z.infer<typeof ResponseCells>;

/** ref로 고른 공용 스키마의 배열일 때의 dataType */
export const REF_LIST_TYPE = 'array';

/**
 * 필드. parent는 공용 스키마 · 엔드포인트(요청 본문) · 응답. ref는 타입으로 고른 공용 스키마(dataType이
 * REF_LIST_TYPE이면 그 배열). enum 스키마에서는 값 하나
 */
export const FieldCells = z.object({
  parent: ItemRef,
  name: IdentifierName,
  dataType: ShortText.default('string'),
  required: z.boolean().default(true),
  nullable: z.boolean().default(false),
  description: LongText.default(''),
  ref: ItemRef.nullable().default(null),
});
export type FieldCells = z.infer<typeof FieldCells>;

export const ApiSpecItem = z.discriminatedUnion('type', [
  fixedDocItemWithSets(ApiItemType.enum.endpoint, EndpointCells),
  fixedDocItem(ApiItemType.enum.schema, ApiSchemaCells),
  fixedDocItem(ApiItemType.enum.error_code, ErrorCodeCells),
  fixedDocItem(ApiItemType.enum.param, ParamCells),
  fixedDocItem(ApiItemType.enum.response, ResponseCells),
  fixedDocItem(ApiItemType.enum.field, FieldCells),
]);

/** API 명세 JSON. 저장 때 이것으로 검증한다(S-6) */
export const ApiSpecContent = DocumentContent.extend({
  items: z.record(z.uuid(), ApiSpecItem),
});
