import {
  ApiItemType,
  DEFAULT_CONTENT_TYPE,
  FIXED_DOC_EXAMPLE_MAX,
  FIXED_DOC_NAME_MAX,
  ResponseCells,
} from '@polaris/schema';
import type { SpecNode } from './api-spec-nodes.ts';
import {
  isObject,
  type JsonObject,
  type OpenApiContext,
  OpenApiNoteKind,
  own,
} from './openapi-context.ts';
import { exampleText } from './openapi-example.ts';
import type { OpenApiSchemas, ReadBody } from './openapi-schema.ts';
import { Extension } from './openapi-types.ts';

/** 내보낼 때 적는 응답 설명. 우리 문서에는 응답 설명 칸이 없다 */
export const responseDescription = (status: number) => `응답 ${status}`;

const JSON_MEDIA = 'json';

export interface OpenApiInput {
  readonly context: OpenApiContext;
  readonly schemas: OpenApiSchemas;
}

interface Media {
  readonly contentType: string;
  readonly media: JsonObject;
}

/** `content`에서 하나만 고른다: JSON 먼저, 없으면 첫 번째 */
export function mediaOf(
  content: unknown,
  context: OpenApiContext,
  place: string,
): Media | null {
  const all = Object.entries(isObject(content) ? content : {});
  const picked =
    all.find(([type]) => type === DEFAULT_CONTENT_TYPE) ??
    all.find(([type]) => type.includes(JSON_MEDIA)) ??
    all[0];
  if (picked === undefined) {
    return null;
  }
  if (all.length > 1) {
    context.note(OpenApiNoteKind.MediaType, place);
  }
  const [contentType, media] = picked;
  return { contentType, media: isObject(media) ? media : {} };
}

function exampleOf(
  media: JsonObject,
  context: OpenApiContext,
  place: string,
): string | undefined {
  const [named] = Object.values(
    (own(media, 'examples') as object | undefined) ?? {},
  ) as unknown[];
  const value = own(media, 'example') ?? own(context.resolve(named), 'value');
  if (value === undefined) {
    return context.absent('');
  }
  const text = exampleText(value);
  if (text.length > FIXED_DOC_EXAMPLE_MAX) {
    context.note(OpenApiNoteKind.Example, place);
    return undefined;
  }
  return text;
}

/** 응답 하나. 에러 코드에서 만든 응답 · 담을 수 없는 상태(default · 4XX)면 null */
export function readResponse(
  key: string,
  value: unknown,
  { context, schemas }: OpenApiInput,
  place: string,
): SpecNode | null {
  const response = context.resolve(value);
  if (own(response, Extension.Generated) === true) {
    return null;
  }
  const at = `${place} · ${key}`;
  const status = ResponseCells.shape.status.safeParse(Number(key));
  if (!status.success) {
    context.note(OpenApiNoteKind.Response, at);
    return null;
  }
  const description = own(response, 'description');
  if (description !== responseDescription(status.data)) {
    context.note(OpenApiNoteKind.ResponseText, at);
  }
  if (isObject(own(response, 'headers'))) {
    context.note(OpenApiNoteKind.Header, at);
  }
  const media = mediaOf(own(response, 'content'), context, at)?.media ?? {};
  const { schema, list, fields } = schemas.body(own(media, 'schema'), at);
  const example = exampleOf(media, context, at);
  context.countItem(example);
  return {
    type: ApiItemType.enum.response,
    key: String(status.data),
    cells: { status: status.data, schema, list, example },
    ...(fields ? { children: { field: fields } } : {}),
  };
}

const NO_BODY: ReadBody = { schema: null, list: false, fields: [] };

export function readRequest(
  operation: JsonObject,
  { context, schemas }: OpenApiInput,
  place: string,
) {
  const at = `${place} · 요청`;
  const request = context.resolve(own(operation, 'requestBody'));
  const media = mediaOf(own(request, 'content'), context, at);
  if (media === null) {
    return {
      body: NO_BODY,
      contentType: context.absent(DEFAULT_CONTENT_TYPE),
      example: '',
    };
  }
  const contentType = media.contentType.trim();
  return {
    body: schemas.body(own(media.media, 'schema'), at),
    contentType:
      contentType === '' || contentType.length > FIXED_DOC_NAME_MAX
        ? DEFAULT_CONTENT_TYPE
        : contentType,
    example: exampleOf(media.media, context, at),
  };
}
