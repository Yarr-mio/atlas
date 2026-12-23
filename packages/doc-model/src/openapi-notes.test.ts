import { DEFAULT_CONTENT_TYPE } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { read } from './openapi-test-fixture.ts';

const OK = { 200: { description: '응답 200' } };

function notesOf(operation: object, rest: object = {}) {
  const { notes } = read({
    openapi: '3.1.0',
    paths: { '/a': { get: { responses: OK, ...operation } } },
    ...rest,
  });
  return Object.fromEntries(notes.map(({ kind, places }) => [kind, places]));
}

const body = (schema: object, media: object = {}) => ({
  responses: {
    200: {
      description: '응답 200',
      content: { [DEFAULT_CONTENT_TYPE]: { schema, ...media } },
    },
  },
});
const object = (properties: object, rest: object = {}) => ({
  type: 'object',
  properties,
  ...rest,
});

describe('담지 못하는 것을 빠짐없이 알린다', () => {
  it('다 담은 파일은 알릴 것이 없다', () => {
    const schema = object({ id: { type: 'string' } }, { required: ['id'] });
    expect(notesOf(body(schema))).toEqual({});
  });

  it('읽지 않는 칸은 처음 보는 것까지 이름과 자리를 알린다', () => {
    const field = { type: 'string', example: '1', readOnly: true };
    const operation = {
      operationId: 'getA',
      'x-internal': true,
      servers: [],
      requestBody: { required: true, content: {} },
      parameters: [
        { name: 'q', in: 'query', style: 'form', schema: { type: 'string' } },
      ],
      ...body(object({ id: field, key: field }, { title: 'A' })),
    };
    const rest = {
      servers: [{ url: 'https://example.test' }],
      webhooks: {},
      info: { title: 't', version: '1', license: {} },
      components: { securitySchemes: { oauth: { type: 'oauth2' } } },
    };
    const { unread } = notesOf(operation, rest);
    expect([...(unread ?? [])].sort()).toEqual([
      'example (GET /a · 200.id 등 2곳)',
      'license (info)',
      'oauth (securitySchemes)',
      'operationId (GET /a)',
      'readOnly (GET /a · 200.id 등 2곳)',
      'required (GET /a · 요청)',
      'servers (GET /a 등 2곳)',
      'style (GET /a · q)',
      'title (GET /a · 200)',
      'webhooks (파일)',
      'x-internal (GET /a)',
    ]);
  });

  it.each([
    ['권한 범위', { security: [{ oauth: ['read'] }] }, { auth: ['GET /a'] }],
    [
      '인증을 골라 쓰는 것',
      { security: [{ user: [] }, { admin: [] }] },
      { auth: ['GET /a'] },
    ],
    [
      '같은 매개변수가 두 번',
      {
        parameters: ['string', 'integer'].map((type) => ({
          name: 'q',
          in: 'query',
          schema: { type },
        })),
      },
      { param: ['GET /a · q'] },
    ],
    [
      '예시가 여럿',
      body({}, { examples: { a: { value: 1 }, b: { value: 2 } } }),
      { example: ['GET /a · 200'] },
    ],
    [
      'JSON이 아닌 응답',
      {
        responses: {
          200: { description: '응답 200', content: { 'text/csv': {} } },
        },
      },
      { media_type: ['GET /a · 200 · text/csv'] },
    ],
    [
      '임의 키를 막는 객체',
      body(object({ id: {} }, { additionalProperties: false })),
      { constraint: ['GET /a · 200'] },
    ],
    [
      '필드에 없는 필수 이름',
      body(object({ id: {} }, { required: ['id', 'ghost'] })),
      { field: ['GET /a · 200.ghost'] },
    ],
    [
      '갈래와 함께 적은 기본값',
      body(object({ id: { anyOf: [{ type: 'string' }], default: 'x' } })),
      { constraint: ['GET /a · 200.id'] },
    ],
    [
      '배열 원소의 설명',
      body(
        object({
          ids: { type: 'array', items: { type: 'string', description: 'x' } },
        }),
      ),
      { unread: ['description (GET /a · 200.ids)'] },
    ],
  ])('%s', (_name, operation, expected) => {
    expect(notesOf(operation)).toEqual(expected);
  });
});
