import type { DocumentContent } from '@polaris/schema';
import { ApiSchemaKind, REF_LIST_TYPE } from '@polaris/schema';
import {
  type ApiEndpointView,
  type ApiErrorCodeView,
  type ApiFieldView,
  type ApiSchemaView,
  apiSpecOf,
} from './api-spec-view.ts';
import { live } from './fixed-doc-items.ts';
import {
  codeBlock,
  labelled,
  oneLine,
  parts,
  type RenderSection,
} from './fixed-doc-markdown.ts';

const NO_BODY = '본문 없음';
const REQUIRED = ' (필수)';

/** 참조를 이름으로 푸는 표 */
interface Names {
  readonly schemas: ReadonlyMap<string, string>;
  readonly errors: ReadonlyMap<string, ApiErrorCodeView>;
  readonly fields: ReadonlyMap<string, readonly ApiFieldView[]>;
}

const described = (text: string) =>
  oneLine(text) === '' ? '' : ` — ${oneLine(text)}`;

const listed = (type: string, list: boolean) => (list ? `${type}[]` : type);

function typeText({ ref, dataType }: ApiFieldView, names: Names): string {
  const name = ref === null ? undefined : names.schemas.get(ref);
  return name === undefined
    ? oneLine(dataType)
    : listed(name, dataType === REF_LIST_TYPE);
}

function fieldText(field: ApiFieldView, names: Names): string {
  const type = typeText(field, names);
  return `${field.name}: ${type}${field.nullable ? ' | null' : ''}${field.required ? REQUIRED : ''}`;
}

function inlineFields(fields: readonly ApiFieldView[], names: Names): string {
  return `{ ${fields.map((field) => fieldText(field, names)).join(', ')} }`;
}

interface Body {
  readonly schema: string | null;
  readonly list: boolean;
  readonly fields: readonly ApiFieldView[];
}

/** 공용 스키마 이름, 또는 딸린 필드. 배열이면 `[]`를 붙이고, withFields면 공용 스키마의 필드까지 편다 */
function bodyText(
  { schema, list, fields }: Body,
  names: Names,
  withFields = false,
): string | null {
  const name = schema === null ? undefined : names.schemas.get(schema);
  if (schema === null || name === undefined) {
    return fields.length === 0
      ? null
      : listed(inlineFields(fields, names), list);
  }
  const shared = names.fields.get(schema) ?? [];
  return withFields && shared.length > 0
    ? `${listed(name, list)} ${inlineFields(shared, names)}`
    : listed(name, list);
}

function outcomeLine(endpoint: ApiEndpointView, names: Names): string {
  const errors = endpoint.errors.flatMap((id) => {
    const error = names.errors.get(id);
    return error ? [`${error.code}(${error.httpStatus})`] : [];
  });
  return parts(
    ...endpoint.responses.map(
      (response) =>
        `응답 ${response.status}: ${bodyText(response, names) ?? NO_BODY}`,
    ),
    labelled('에러:', errors.join(', ')),
  );
}

function endpointSection(
  endpoint: ApiEndpointView,
  names: Names,
): RenderSection {
  const { requestSchema, requestList, requestFields } = endpoint;
  const request = bodyText(
    { schema: requestSchema, list: requestList, fields: requestFields },
    names,
    true,
  );
  return {
    itemKey: endpoint.id,
    name: endpoint.name,
    tags: endpoint.tags,
    repoAlias: endpoint.repoAlias,
    lines: [
      parts(
        endpoint.summary,
        `status ${endpoint.status}`,
        `auth ${endpoint.auth}`,
        labelled('repo', endpoint.repoAlias),
      ),
      oneLine(endpoint.description),
      labelled('태그:', oneLine(endpoint.tags.join(', '))),
      ...endpoint.params.map(
        (param) =>
          `매개변수: ${param.name}: ${oneLine(param.dataType)} (${param.in}${param.required ? ', 필수' : ''})${described(param.description)}`,
      ),
      request === null
        ? ''
        : `요청: ${request}${labelled(' ·', oneLine(endpoint.requestContentType))}`,
      ...codeBlock('요청 예시', endpoint.requestExample),
      outcomeLine(endpoint, names),
      ...endpoint.responses.flatMap(({ status, example }) =>
        codeBlock(`응답 ${status} 예시`, example),
      ),
    ],
  };
}

function schemaSection(schema: ApiSchemaView, names: Names): RenderSection {
  const isEnum = schema.kind === ApiSchemaKind.enum.enum;
  return {
    itemKey: schema.id,
    name: schema.name,
    lines: [
      parts(
        '공용 스키마',
        schema.kind,
        labelled('ERD 테이블 anchor', schema.erdTable),
      ),
      oneLine(schema.description),
      ...schema.fields.map((field) =>
        isEnum
          ? `- ${field.name}${described(field.description)}`
          : `- ${fieldText(field, names)}${described(field.description)}`,
      ),
    ],
  };
}

function errorSection(error: ApiErrorCodeView): RenderSection {
  return {
    itemKey: error.id,
    name: error.code,
    lines: [
      parts('에러 코드', `HTTP ${error.httpStatus}`, error.message),
      labelled('처리:', oneLine(error.handling)),
    ],
  };
}

export function apiSpecSections({ items }: DocumentContent): RenderSection[] {
  const view = apiSpecOf(items);
  const schemas = live(view.schemas);
  const errorCodes = live(view.errorCodes);
  const names: Names = {
    schemas: new Map(schemas.map(({ id, name }) => [id, name])),
    errors: new Map(errorCodes.map((error) => [error.id, error])),
    fields: new Map(schemas.map(({ id, fields }) => [id, fields])),
  };
  return [
    ...live(view.endpoints).map((item) => endpointSection(item, names)),
    ...schemas.map((item) => schemaSection(item, names)),
    ...errorCodes.map(errorSection),
  ];
}
