import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import {
  addApiEndpoint,
  addApiErrorCode,
  addApiField,
  addApiParam,
  addApiResponse,
  addApiSchema,
  setApiEndpointError,
} from './api-spec-commands.ts';
import { importApiSpec } from './api-spec-import.ts';
import { liveItemIds, planApiImport } from './api-spec-import-plan.ts';
import { selectApiSpec } from './api-spec-view.ts';
import { contentOf, idOf, newDoc } from './fixed-doc-test-fixture.ts';
import { read } from './openapi-test-fixture.ts';

/** 파일에는 GET /kept(응답 200) 하나만 있다. 스키마 · 에러 코드는 비어 있다 */
const FILE = {
  openapi: '3.1.0',
  'x-polaris-format': 1,
  paths: { '/kept': { get: { responses: { 200: {} } } } },
};

function opened() {
  const doc = newDoc();
  const endpoint = (path: string) =>
    idOf(addApiEndpoint(doc, { method: 'get', path }));
  const kept = endpoint('/kept');
  const gone = endpoint('/gone');
  const response = idOf(addApiResponse(doc, { parent: kept, status: 404 }));
  addApiField(doc, { parent: response, name: 'reason' });
  addApiParam(doc, { parent: kept, name: 'page' });
  const schema = idOf(addApiSchema(doc, { name: 'Old' }));
  const error = idOf(addApiErrorCode(doc, { code: 'OLD', httpStatus: 400 }));
  return { doc, kept, gone, response, schema, error, known: liveItemIds(doc) };
}

const { draft } = read(FILE);

const namesOf = (doc: Y.Doc) => {
  const { endpoints, schemas, errorCodes } = selectApiSpec(doc);
  return {
    endpoints: endpoints.map(({ name }) => name),
    schemas: schemas.map(({ name }) => name),
    errors: errorCodes.map(({ code }) => code),
    responses: endpoints[0]?.responses.map(({ status }) => status),
  };
};

describe('OpenAPI 가져오기가 지우는 것', () => {
  it('남는 엔드포인트 안에서 지워지는 매개변수 · 응답도 이름을 알린다', () => {
    const { doc, known } = opened();
    expect(planApiImport(doc, draft, known)).toMatchObject({
      endpoint: [
        {
          kind: 'updated',
          name: 'GET /kept',
          removals: [
            { type: 'param', path: ['page'] },
            { type: 'response', path: ['404'] },
          ],
        },
        { kind: 'deleted', name: 'GET /gone' },
      ],
      schema: [{ kind: 'deleted', name: 'Old' }],
      error_code: [{ kind: 'deleted', name: 'OLD' }],
    });
  });

  it('지울 스키마를 쓰는 남는 항목의 수를 알린다. 함께 지워지는 곳은 세지 않는다', () => {
    const { doc, kept, gone, response, schema } = opened();
    addApiField(doc, { parent: response, name: 'one', ref: schema });
    addApiField(doc, { parent: kept, name: 'two', ref: schema });
    addApiField(doc, { parent: gone, name: 'three', ref: schema });
    addApiField(doc, { parent: schema, name: 'self', ref: schema });
    const plan = planApiImport(doc, draft);
    expect(plan.schema).toMatchObject([{ name: 'Old', users: 1 }]);
    const onlySchemas = read({
      openapi: '3.1.0',
      components: { schemas: { Other: { type: 'object' } } },
    });
    expect(planApiImport(doc, onlySchemas.draft).schema).toMatchObject([
      { name: 'Other', users: 0 },
      { name: 'Old', users: 2 },
    ]);
  });

  it('미리보기를 연 뒤에 생긴 항목은 지우지 않고, 그때 있던 것만 지운다', () => {
    const { doc, kept, known } = opened();
    const before = planApiImport(doc, draft, known);
    addApiEndpoint(doc, { method: 'post', path: '/teammate' });
    addApiResponse(doc, { parent: kept, status: 500 });
    addApiSchema(doc, { name: 'Teammate' });
    addApiErrorCode(doc, { code: 'TEAMMATE', httpStatus: 409 });
    expect(planApiImport(doc, draft, known)).toEqual(before);

    importApiSpec(doc, draft, { known });
    contentOf(doc, 'api_spec');
    expect(namesOf(doc)).toEqual({
      endpoints: ['GET /kept', 'POST /teammate'],
      schemas: ['Teammate'],
      errors: ['TEAMMATE'],
      responses: [500, 200],
    });
  });

  it('연 뒤에 생긴 것이 안에 있거나 그것이 고른 항목도 남긴다', () => {
    const { doc, gone, response, schema, error, known } = opened();
    const inner = idOf(addApiResponse(doc, { parent: gone, status: 201 }));
    addApiField(doc, { parent: inner, name: 'id', ref: schema });
    addApiField(doc, { parent: response, name: 'detail' });
    const added = idOf(addApiEndpoint(doc, { method: 'put', path: '/new' }));
    setApiEndpointError(doc, added, { errorCode: error, on: true });

    importApiSpec(doc, draft, { known });
    contentOf(doc, 'api_spec');
    expect(namesOf(doc)).toEqual({
      endpoints: ['GET /kept', 'GET /gone', 'PUT /new'],
      schemas: ['Old'],
      errors: ['OLD'],
      responses: [404, 200],
    });
  });
});
