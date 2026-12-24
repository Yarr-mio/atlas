import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import {
  addApiEndpoint,
  addApiField,
  addApiResponse,
  addApiSchema,
  updateApiEndpoint,
  updateApiResponse,
} from './api-spec-commands.ts';
import { importApiSpec } from './api-spec-import.ts';
import {
  contentOf,
  idOf,
  newDoc,
  peerOf,
  projected,
} from './fixed-doc-test-fixture.ts';
import { exported, fullSpec, read } from './openapi-test-fixture.ts';

/** 항목 id → content_hash 입력. 이것이 바뀌면 연결된 기획에 "바뀜" 배지가 뜬다(#366) */
const contractsOf = (doc: Y.Doc) =>
  Object.fromEntries(
    projected(contentOf(doc, 'api_spec'), 'api_spec').map(
      ({ itemKey, content }) => [itemKey, content],
    ),
  );

/** 다른 도구가 만든 파일. 배열 본문 · 배열 응답이 공용 스키마를 가리킨다 */
const item = { $ref: '#/components/schemas/Item' };
const json = (schema: object) => ({ 'application/json': { schema } });
const FILE = {
  openapi: '3.1.0',
  paths: {
    '/items': {
      post: {
        tags: ['items'],
        requestBody: { content: json({ type: 'array', items: item }) },
        responses: {
          200: { content: json({ type: 'array', items: item }) },
          201: { content: json(item) },
        },
      },
    },
  },
  components: {
    schemas: {
      Item: { type: 'object', properties: { id: { type: 'string' } } },
    },
  },
};

describe('OpenAPI 가져오기와 연결된 기획의 "바뀜" 배지(AC-CD-19)', () => {
  it('같은 파일을 두 번 가져와도 뜨지 않는다', () => {
    const doc = newDoc();
    importApiSpec(doc, read(FILE).draft);
    const before = contractsOf(doc);
    expect(Object.keys(before)).toHaveLength(2);
    importApiSpec(doc, read(FILE).draft);
    expect(contractsOf(doc)).toEqual(before);
  });

  it('내보낸 파일을 다시 가져와도 뜨지 않는다', () => {
    const { doc } = fullSpec();
    const copy = peerOf(doc);
    importApiSpec(copy, read(exported(doc)).draft);
    expect(contractsOf(copy)).toEqual(contractsOf(doc));
  });

  it('요청 · 응답이 배열로 바뀌면 그 엔드포인트만 뜨고, 되돌리면 전과 같다', () => {
    const doc = newDoc();
    const schema = idOf(addApiSchema(doc, { name: 'Item' }));
    addApiField(doc, { parent: schema, name: 'id' });
    const save = idOf(
      addApiEndpoint(doc, {
        method: 'post',
        path: '/items',
        requestSchema: schema,
      }),
    );
    addApiEndpoint(doc, { method: 'get', path: '/me', requestSchema: schema });
    const response = idOf(
      addApiResponse(doc, { parent: save, status: 200, schema }),
    );
    const before = contractsOf(doc);
    const toggles = [
      (on: boolean) => updateApiEndpoint(doc, save, { requestList: on }),
      (on: boolean) => updateApiResponse(doc, response, { list: on }),
    ];
    for (const toggle of toggles) {
      toggle(true);
      const after = contractsOf(doc);
      expect(after[save]).not.toBe(before[save]);
      expect({ ...after, [save]: before[save] }).toEqual(before);
      toggle(false);
      expect(contractsOf(doc)).toEqual(before);
    }
  });
});
