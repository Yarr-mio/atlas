import {
  addApiEndpoint,
  addApiErrorCode,
  addApiField,
  addApiResponse,
  addApiSchema,
  ensureSchemaVersion,
  type FixedDocEdit,
  selectApiSpec,
  setApiEndpointError,
  setApiEndpointTag,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { endpointGroups, NO_TAG } from '@/editors/api-spec/lib/endpoint-groups';
import { errorCodeUsages, schemaUsage } from '@/editors/api-spec/lib/usages';

function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(edit.reason);
  }
  return edit.id;
}

function newDoc() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

describe('API 명세 사용처', () => {
  it('스키마를 쓰는 요청 · 응답 · 배열 · 필드 · 다른 스키마를 모으고 자기 참조는 뺀다', () => {
    const doc = newDoc();
    const posting = idOf(addApiSchema(doc, { name: 'Posting' }));
    const page = idOf(addApiSchema(doc, { name: 'Page' }));
    addApiField(doc, { parent: posting, name: 'similar', ref: posting });
    addApiField(doc, { parent: page, name: 'items', ref: posting });
    const post = idOf(
      addApiEndpoint(doc, {
        method: 'post',
        path: '/saves',
        requestSchema: posting,
      }),
    );
    addApiResponse(doc, { parent: post, status: 201, schema: posting });
    const get = idOf(addApiEndpoint(doc, { method: 'get', path: '/saves' }));
    addApiResponse(doc, {
      parent: get,
      status: 200,
      schema: posting,
      list: true,
    });
    addApiField(doc, { parent: get, name: 'one', ref: posting });
    addApiEndpoint(doc, { method: 'get', path: '/health' });

    const usage = schemaUsage(selectApiSpec(doc), posting);
    expect(usage.count).toBe(3);
    expect(
      usage.endpoints.map(({ endpoint, places }) => [endpoint.name, places]),
    ).toEqual([
      ['POST /saves', ['요청', '201 응답']],
      ['GET /saves', ['요청 필드 one', '200 응답 (배열)']],
    ]);
    expect(
      usage.schemas.map(({ schema, places }) => [schema.name, places]),
    ).toEqual([['Page', ['필드 items']]]);
  });

  it('에러 코드를 고른 엔드포인트를 모은다', () => {
    const doc = newDoc();
    const code = idOf(addApiErrorCode(doc, { code: 'A', httpStatus: 400 }));
    const one = idOf(addApiEndpoint(doc, { method: 'get', path: '/1' }));
    addApiEndpoint(doc, { method: 'get', path: '/2' });
    setApiEndpointError(doc, one, { errorCode: code, on: true });
    const usages = errorCodeUsages(selectApiSpec(doc).endpoints);
    expect(usages.get(code)?.map(({ name }) => name)).toEqual(['GET /1']);
  });
});

describe('태그별 엔드포인트 목록', () => {
  it('태그는 처음 나온 순서, 여러 태그면 묶음마다, 태그 없는 것은 끝', () => {
    const doc = newDoc();
    const add = (path: string, ...tags: string[]) => {
      const id = idOf(addApiEndpoint(doc, { method: 'get', path }));
      tags.forEach((tag) => setApiEndpointTag(doc, id, { tag, on: true }));
    };
    add('/health');
    expect(endpointGroups(selectApiSpec(doc).endpoints)[0]?.tag).toBeNull();
    add('/saves', 'saves');
    add('/both', 'auth', 'saves');
    const groups = endpointGroups(selectApiSpec(doc).endpoints);
    expect(
      groups.map(({ tag, endpoints }) => [tag, endpoints.map((e) => e.path)]),
    ).toEqual([
      ['saves', ['/saves', '/both']],
      ['auth', ['/both']],
      [NO_TAG, ['/health']],
    ]);
  });
});
