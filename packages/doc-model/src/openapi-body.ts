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
import { ReadKeys } from './openapi-keys.ts';
import { Extension } from './openapi-types.ts';

/** 내보낼 때 적는 응답 설명. 우리 문서에는 응답 설명 칸이 없다 */
export const responseDescription = (status: number) => `응답 ${status}`;

const JSON_MEDIA = 'json';
const STATUS = /^\d{3}$/;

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
  context.unread(media, ReadKeys.media, place);
  return { contentType, media: isObject(media) ? media : {} };
}

function exampleOf(
  media: JsonObject,
  context: OpenApiContext,
  place: string,
): string | undefined {
  const examples = own(media, 'examples');
  const named: unknown[] = isObject(examples) ? Object.values(examples) : [];
  const value =
    own(media, 'example') ?? own(context.resolve(named[0]), 'value');
  if (named.length > 1 || (named.length > 0 && value === undefined)) {
    context.note(OpenApiNoteKind.Example, place);
  }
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

/** 응답의 본문. 우리 응답에는 헤더 · 콘텐츠 타입 칸이 없다 */
function responseMedia(
  response: unknown,
  context: OpenApiContext,
  place: string,
): JsonObject {
  if (isObject(own(response, 'headers'))) {
    context.note(OpenApiNoteKind.Header, place);
  }
  context.unread(response, ReadKeys.response, place);
  const picked = mediaOf(own(response, 'content'), context, place);
  if (picked === null) {
    return {};
  }
  if (picked.contentType !== DEFAULT_CONTENT_TYPE) {
    const at = `${place} · ${picked.contentType}`;
    context.note(OpenApiNoteKind.MediaType, at);
  }
  return picked.media;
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
  const status = ResponseCells.shape.status.safeParse(
    STATUS.test(key) ? Number(key) : undefined,
  );
  if (!status.success) {
    context.note(OpenApiNoteKind.Response, at);
    return null;
  }
  if (own(response, 'description') !== responseDescription(status.data)) {
    context.note(OpenApiNoteKind.ResponseText, at);
  }
  const media = responseMedia(response, context, at);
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
  context.unread(request, ReadKeys.requestBody, at);
  const media = mediaOf(own(request, 'content'), context, at);
  if (media === null) {
    return {
      body: NO_BODY,
      contentType: context.absent(DEFAULT_CONTENT_TYPE),
      example: '',
    };
  }
  const contentType = media.contentType.trim();
  const isFit = contentType !== '' && contentType.length <= FIXED_DOC_NAME_MAX;
  if (!isFit) {
    context.note(OpenApiNoteKind.MediaType, at);
  }
  return {
    body: schemas.body(own(media.media, 'schema'), at),
    contentType: isFit ? contentType : DEFAULT_CONTENT_TYPE,
    example: exampleOf(media.media, context, at),
  };
}
