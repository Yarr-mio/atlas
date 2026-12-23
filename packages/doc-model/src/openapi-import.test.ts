import { DEFAULT_CONTENT_TYPE } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { addApiEndpoint, updateApiEndpoint } from './api-spec-commands.ts';
import { importApiSpec } from './api-spec-import.ts';
import { planApiImport } from './api-spec-import-plan.ts';
import { selectApiSpec } from './api-spec-view.ts';
import {
  contentOf,
  idOf,
  newDoc,
  ORIGIN,
  undoOf,
} from './fixed-doc-test-fixture.ts';
import { fullSpec, read } from './openapi-test-fixture.ts';
describe('다른 도구가 만든 OpenAPI 가져오기', () => {
  const operation = { responses: { 200: { description: 'OK' } } };
  const file = (paths: object, rest: object = {}) => ({
    openapi: '3.1.0',
    info: { title: 't', version: '1' },
    paths,
    ...rest,
  });

  it('기존 10개 중 8개가 있으면 8개의 id를 유지한다(AC-CM-08)', () => {
    const doc = newDoc();
    const ids = Array.from({ length: 10 }, (_, n) =>
      idOf(addApiEndpoint(doc, { method: 'get', path: `/items/${n}` })),
    );
    updateApiEndpoint(doc, ids[0]!, { summary: '사람이 쓴 요약' });
    const kept = ids.slice(0, 8);
    const paths = Object.fromEntries(
      kept.map((_, n) => [
        `/items/${n}`,
        { get: n === 1 ? { ...operation, summary: '새 요약' } : operation },
      ]),
    );
    const { draft } = read(file({ ...paths, '/new': { post: operation } }));
    const plan = planApiImport(doc, draft);
    const count = (kind: string) =>
      plan.endpoint.filter((change) => change.kind === kind).length;
    expect([count('added'), count('updated'), count('deleted')]).toEqual([
      1, 8, 2,
    ]);

    const undo = undoOf(doc);
    const before = selectApiSpec(doc);
    importApiSpec(doc, draft, { origin: ORIGIN });
    const { endpoints } = selectApiSpec(doc);
    expect(endpoints.slice(0, 8).map(({ id }) => id)).toEqual(kept);
    expect(endpoints.map(({ name }) => name)).toContain('POST /new');
    expect(endpoints).toHaveLength(9);
    // 파일에 없는 칸은 사람이 쓴 것이 남는다
    expect(endpoints[0]?.summary).toBe('사람이 쓴 요약');
    expect(endpoints[1]?.summary).toBe('새 요약');
    undo.undo();
    expect(selectApiSpec(doc)).toEqual(before);
  });

  it('paths만 있는 파일은 공용 스키마 · 에러 코드를 지우지 않는다', () => {
    const { doc } = fullSpec();
    const plan = planApiImport(doc, read(file({})).draft);
    expect(plan.schema).toEqual([]);
    expect(plan.error_code).toEqual([]);
    expect(plan.endpoint.map(({ kind }) => kind)).toEqual([
      'deleted',
      'deleted',
      'deleted',
    ]);
  });

  it('이름 · 타입 · 참조를 우리 모양으로 옮기고, 못 담은 것을 알려 준다', () => {
    const doc = newDoc();
    const { draft, notes } = read(
      file(
        {
          '/users/{id}': {
            parameters: [{ $ref: '#/components/parameters/id' }],
            get: {
              ...operation,
              security: [{ bearer: [] }],
              parameters: [
                { name: 'ids[]', in: 'query', schema: { type: 'string' } },
                {
                  name: 'limit',
                  in: 'query',
                  schema: { type: 'integer', maximum: 100 },
                },
              ],
              responses: {
                200: {
                  description: '찾은 사람',
                  content: {
                    [DEFAULT_CONTENT_TYPE]: {
                      schema: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/user_dto' },
                      },
                    },
                  },
                },
                default: { description: '그 밖' },
              },
            },
            trace: operation,
          },
        },
        {
          components: {
            parameters: {
              id: {
                name: 'id',
                in: 'path',
                required: true,
                schema: { $ref: '#/components/schemas/UserId' },
              },
            },
            schemas: {
              UserId: { type: 'string', format: 'uuid' },
              Base: { type: 'object', properties: { id: { type: 'string' } } },
              user_dto: {
                allOf: [
                  { $ref: '#/components/schemas/Base' },
                  {
                    type: 'object',
                    required: ['role'],
                    properties: {
                      role: { $ref: '#/components/schemas/Role' },
                      boss: {
                        anyOf: [
                          { $ref: '#/components/schemas/user_dto' },
                          { type: 'null' },
                        ],
                      },
                      ids: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/UserId' },
                      },
                    },
                  },
                ],
              },
              Role: { type: 'string', enum: ['admin', 'power user', null] },
            },
          },
        },
      ),
    );
    importApiSpec(doc, draft);
    contentOf(doc, 'api_spec');
    const { endpoints, schemas } = selectApiSpec(doc);
    const byName = new Map(schemas.map((schema) => [schema.name, schema]));
    const user = byName.get('UserDto');
    expect(schemas.map(({ name }) => name)).toEqual([
      'Base',
      'UserDto',
      'Role',
    ]);
    expect(endpoints[0]).toMatchObject({
      auth: 'user',
      params: [
        { name: 'id', in: 'path', dataType: 'uuid', required: true },
        { name: 'limit', dataType: 'integer' },
      ],
      responses: [{ status: 200, schema: user?.id, list: true }],
    });
    expect(user?.fields).toMatchObject([
      { name: 'id', required: false },
      { name: 'role', ref: byName.get('Role')?.id, required: true },
      { name: 'boss', ref: user?.id, nullable: true },
      { name: 'ids', dataType: 'uuid[]' },
    ]);
    expect(byName.get('Role')?.fields.map(({ name }) => name)).toEqual([
      'admin',
    ]);
    const places = Object.fromEntries(
      notes.map((note) => [note.kind, [...note.places].sort()]),
    );
    expect(places).toEqual({
      alias: ['UserId'],
      renamed: ['user_dto → UserDto'],
      endpoint: ['TRACE /users/{id}'],
      param: ['GET /users/{id} · ids[]'],
      constraint: ['GET /users/{id} · limit', 'Role'],
      response: ['GET /users/{id} · default'],
      response_text: ['GET /users/{id} · 200'],
      field: ['Role.power user'],
    });
  });
});
