import { DEFAULT_CONTENT_TYPE } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { readOpenApi } from './openapi-read.ts';
import { read } from './openapi-test-fixture.ts';
/** 2MB 아래의 파일로 되풀이한 것. 막기 전에는 하나에 CPU 40초를 넘거나 메모리가 바닥났다 */
const USES = 8000;
const BIG = 20_000;
const LONG = 500_000;
/** 다른 테스트와 함께 돌아도 넘지 않게 여유를 둔 CPU 시간(5초) */
const CPU_LIMIT_US = 5_000_000;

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

  const REFS = '#/components/schemas/';
  const many = (count: number, entry: (n: number) => [string, unknown]) =>
    Object.fromEntries(Array.from({ length: count }, (_, n) => entry(n)));
  const paths = (value: unknown) =>
    many(USES, (n) => [`/p${n}`, value] as [string, unknown]);
  const response = (value: object) => ({
    paths: paths({
      get: { responses: { 200: { $ref: '#/components/responses/R' } } },
    }),
    components: { responses: { R: value } },
  });

  it.each([
    [
      '큰 스키마를 allOf로 되풀이',
      {
        components: {
          schemas: {
            B: { type: 'object', properties: many(BIG, (n) => [`p${n}`, {}]) },
            ...many(USES, (n) => [`C${n}`, { allOf: [{ $ref: REFS + 'B' }] }]),
          },
        },
      },
    ],
    [
      '콘텐츠 타입이 많은 응답을 되풀이',
      response({ content: many(BIG, (n) => [`a/${n}`, {}]) }),
    ],
    [
      '큰 예시를 되풀이',
      response({
        content: { [DEFAULT_CONTENT_TYPE]: { example: Array(BIG).fill(1) } },
      }),
    ],
    [
      '태그가 많은 경로를 되풀이',
      {
        x: { get: { tags: Array(BIG).fill('t') } },
        paths: paths({ $ref: '#/x' }),
      },
    ],
    [
      '태그가 아주 많은 엔드포인트',
      {
        paths: {
          '/a': {
            get: { tags: Array.from(Array(LONG / 5), (_, n) => `t${n}`) },
          },
        },
      },
    ],
    [
      '아주 긴 이름을 되풀이',
      {
        components: {
          parameters: { P: { in: 'query', name: 'n '.repeat(LONG) } },
        },
        paths: paths({
          get: { parameters: [{ $ref: '#/components/parameters/P' }] },
        }),
      },
    ],
    [
      '파일 전체의 인증이 아주 많음',
      { security: Array(BIG).fill({ a: [] }), paths: paths({ get: {} }) },
    ],
  ])('%s: 오래 멈추지 않고 거부한다', (_name, root) => {
    const start = process.cpuUsage();
    expect(problemOf(file(root))).toEqual(['too_large', '']);
    const { user, system } = process.cpuUsage(start);
    expect(user + system).toBeLessThan(CPU_LIMIT_US);
  });

  it.each([
    ['글', { paths: { '/a': { get: { description: '앞\0뒤' } } } }, '앞␀뒤'],
    ['경로', { paths: { '/a\0': { get: {} } } }, '/a␀'],
    ['예시', get({ example: { note: '\0' } }), '␀'],
  ])('NUL 글자(%s): 저장되지 않으므로 거부한다', (_name, root, place) => {
    expect(problemOf(file(root))).toEqual(['nul_text', place]);
  });

  it('예시 안의 $ref 글자는 참조로 보지 않는다', () => {
    const example = { $ref: 'https://example.com' };
    expect(problemOf(file(get({ type: 'object', example })))).toBe('ok');
  });
});
