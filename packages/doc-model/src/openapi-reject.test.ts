import { DEFAULT_CONTENT_TYPE } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { readOpenApi } from './openapi-read.ts';
import { read } from './openapi-test-fixture.ts';
describe('받지 않는 OpenAPI 파일', () => {
  const file = (rest: object) => ({ openapi: '3.1.0', ...rest });
  const get = (schema: unknown) => ({
    paths: {
      '/a': {
        get: {
          responses: {
            200: { content: { [DEFAULT_CONTENT_TYPE]: { schema } } },
          },
        },
      },
    },
  });
  const problemOf = (root: unknown) => {
    const result = readOpenApi(root);
    return result.ok ? 'ok' : [result.problem, result.place];
  };
  const LOOP = '#/components/schemas/A';

  it.each([
    ['글', 'hello', 'not_openapi', ''],
    ['빈 값', null, 'not_openapi', ''],
    ['다른 JSON', { name: 'pkg' }, 'not_openapi', ''],
    ['3.0', { openapi: '3.0.3', paths: {} }, 'version', '3.0.3'],
    ['Swagger', { swagger: '2.0', paths: {} }, 'version', '2.0'],
    [
      '밖을 가리키는 $ref',
      file(get({ $ref: 'https://evil.test/a.json#/A' })),
      'external_ref',
      'https://evil.test/a.json#/A',
    ],
    [
      '다른 파일 $ref',
      file({ components: { schemas: { A: { $ref: './b.yaml' } } } }),
      'external_ref',
      './b.yaml',
    ],
    ['없는 $ref', file(get({ $ref: '#/nope' })), 'missing_ref', '#/nope'],
    [
      '물려받은 이름 $ref',
      file(get({ $ref: '#/constructor' })),
      'missing_ref',
      '#/constructor',
    ],
    [
      '자기만 가리키는 $ref',
      file({
        ...get({ $ref: LOOP }),
        components: { schemas: { A: { $ref: LOOP } } },
      }),
      'ref_loop',
      LOOP,
    ],
    [
      '겹치는 스키마 이름',
      file({
        components: {
          schemas: { user_a: { type: 'object' }, UserA: { type: 'object' } },
        },
      }),
      'schema_name',
      'user_a, UserA',
    ],
    [
      '바꿀 수 없는 스키마 이름',
      file({ components: { schemas: { 사용자: { type: 'object' } } } }),
      'schema_name',
      '사용자',
    ],
  ])('%s', (_name, root, problem, place) => {
    expect(problemOf(root)).toEqual([problem, place]);
  });

  it('배열을 거쳐 자기를 가리키는 스키마는 끊어서 읽는다', () => {
    const tree = { type: 'array', items: { $ref: LOOP } };
    const result = read(
      file({ ...get({ $ref: LOOP }), components: { schemas: { A: tree } } }),
    );
    expect(result.notes.map(({ kind }) => kind)).toContain('nested');
  });

  it('너무 깊은 파일 · 자기를 담은 별칭은 바로 거부한다', () => {
    let deep: object = {};
    for (let n = 0; n < 100_000; n += 1) {
      deep = { deep };
    }
    expect(problemOf(file({ deep }))).toEqual(['too_deep', '']);
    const self: Record<string, unknown> = file({});
    self['self'] = self;
    expect(problemOf(self)).toEqual(['too_deep', '']);
  });

  it('별칭 폭탄 · 정의를 거듭 펴는 파일은 거부한다', () => {
    let bomb: unknown = 'lol';
    for (let n = 0; n < 12; n += 1) {
      bomb = Array.from({ length: 10 }, () => bomb);
    }
    expect(problemOf(file({ bomb }))).toEqual(['too_large', '']);

    const names = Array.from({ length: 40 }, (_, n) => `A${n}`);
    const schemas = Object.fromEntries(
      names.map((name, n) => {
        const next = { $ref: `#/components/schemas/${names[n + 1]}` };
        return [
          name,
          n === names.length - 1
            ? { type: 'string' }
            : { oneOf: [next, { type: 'array', items: next }] },
        ];
      }),
    );
    const root = file({
      ...get({ $ref: LOOP + '0' }),
      components: { schemas },
    });
    expect(problemOf(root)).toEqual(['too_large', '']);

    const example = 'x'.repeat(19_000);
    const shared = {
      openapi: '3.1.0',
      components: {
        responses: {
          Big: { content: { [DEFAULT_CONTENT_TYPE]: { example } } },
        },
      },
      paths: Object.fromEntries(
        Array.from({ length: 200 }, (_, n) => [
          `/a/${n}`,
          {
            get: { responses: { 400: { $ref: '#/components/responses/Big' } } },
          },
        ]),
      ),
    };
    expect(problemOf(shared)).toEqual(['too_large', '']);
  });

  it('예시 안의 $ref 글자는 참조로 보지 않는다', () => {
    const example = { $ref: 'https://example.com' };
    expect(problemOf(file(get({ type: 'object', example })))).toBe('ok');
  });
});
