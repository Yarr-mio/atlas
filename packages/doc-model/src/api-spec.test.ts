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
  setApiEndpointTag,
  updateApiEndpoint,
  updateApiErrorCode,
  updateApiField,
  updateApiParam,
  updateApiResponse,
  updateApiSchema,
} from './api-spec-commands.ts';
import { selectApiSpec } from './api-spec-view.ts';
import { deleteFixedItem, moveFixedItem } from './fixed-doc-commands.ts';
import {
  diffFixedDoc,
  findFixedDocItem,
  fixedDocDuplicates,
  projectFixedDoc,
} from './fixed-doc-projection.ts';
import {
  contentOf,
  idOf,
  merge,
  newDoc,
  ORIGIN,
  peerOf,
  undoOf,
} from './fixed-doc-test-fixture.ts';

function setup() {
  const doc = newDoc();
  const schema = idOf(addApiSchema(doc, { name: 'SavedPosting' }));
  const field = idOf(addApiField(doc, { parent: schema, name: 'postingId' }));
  const error = idOf(
    addApiErrorCode(doc, { code: 'SAVE_LIMIT_EXCEEDED', httpStatus: 409 }),
  );
  const save = idOf(addApiEndpoint(doc, { method: 'post', path: '/saves' }));
  const response = idOf(
    addApiResponse(doc, { parent: save, status: 201, schema }),
  );
  setApiEndpointError(doc, save, { errorCode: error, on: true });
  return { doc, schema, field, error, save, response };
}

const spec = (doc: Y.Doc) => contentOf(doc, 'api_spec');
const names = (doc: Y.Doc) => selectApiSpec(doc).endpoints.map((e) => e.name);
const hashInput = (doc: Y.Doc, id: string) =>
  projectFixedDoc(spec(doc), 'api_spec').find((a) => a.itemKey === id)?.content;

describe('API 명세 명령', () => {
  it('엔드포인트에 딸린 매개변수 · 응답 · 필드 · 에러 코드를 함께 읽는다', () => {
    const { doc, schema, error, save, response } = setup();
    addApiParam(doc, { parent: save, name: 'dryRun', in: 'query' });
    addApiField(doc, { parent: response, name: 'inline', ref: schema });

    const [endpoint] = selectApiSpec(doc).endpoints;
    expect(endpoint).toMatchObject({
      name: 'POST /saves',
      status: 'draft',
      auth: 'user',
      errors: [error],
      params: [{ name: 'dryRun', dataType: 'string', required: false }],
      responses: [
        { status: 201, schema, fields: [{ name: 'inline', ref: schema }] },
      ],
    });
  });

  it('같은 METHOD path · 스키마 이름 · 에러 코드는 거부하고 기존 항목을 알려 준다(AC-CM-03)', () => {
    const { doc, schema, error, save } = setup();
    expect(addApiEndpoint(doc, { method: 'post', path: '/saves' })).toEqual({
      ok: false,
      reason: 'duplicate',
      existing: save,
    });
    expect(addApiSchema(doc, { name: 'SavedPosting' })).toMatchObject({
      existing: schema,
    });
    expect(
      addApiErrorCode(doc, { code: 'SAVE_LIMIT_EXCEEDED', httpStatus: 400 }),
    ).toMatchObject({ existing: error });

    const list = idOf(addApiEndpoint(doc, { method: 'get', path: '/saves' }));
    expect(updateApiEndpoint(doc, list, { method: 'post' })).toMatchObject({
      reason: 'duplicate',
      existing: save,
    });
    expect(names(doc)).toEqual(['POST /saves', 'GET /saves']);
  });

  it('모양이 어긋난 칸은 이름을 알려 주고 문서를 바꾸지 않는다', () => {
    const { doc, save } = setup();
    expect(updateApiEndpoint(doc, save, { path: 'saves' })).toEqual({
      ok: false,
      reason: 'invalid',
      fields: ['path'],
    });
    expect(addApiSchema(doc, { name: 'saved_posting' })).toMatchObject({
      fields: ['name'],
    });
    expect(names(doc)).toEqual(['POST /saves']);
  });

  it('없거나 지운 부모에는 딸린 항목을 만들지 않는다', () => {
    const { doc, save, response, error } = setup();
    expect(addApiParam(doc, { parent: error, name: 'a' })).toMatchObject({
      reason: 'missing',
    });
    deleteFixedItem(doc, save);
    expect(addApiField(doc, { parent: response, name: 'a' })).toMatchObject({
      reason: 'missing',
    });
  });

  it('지우면 숨고 되돌리면 딸린 항목까지 돌아온다', () => {
    const { doc, save } = setup();
    const undo = undoOf(doc);
    deleteFixedItem(doc, save, ORIGIN);
    expect(names(doc)).toEqual([]);
    undo.undo();
    expect(selectApiSpec(doc).endpoints[0]?.responses).toHaveLength(1);
  });

  it('지운 스키마 · 에러 코드를 가리키던 참조는 끊긴다', () => {
    const { doc, schema, error } = setup();
    deleteFixedItem(doc, schema);
    deleteFixedItem(doc, error);
    expect(selectApiSpec(doc).endpoints[0]).toMatchObject({
      errors: [],
      responses: [{ schema: null }],
    });
  });

  it('순서를 바꿔도 id는 그대로다', () => {
    const { doc, save } = setup();
    const list = idOf(addApiEndpoint(doc, { method: 'get', path: '/saves' }));
    moveFixedItem(doc, list, { after: null });
    expect(selectApiSpec(doc).endpoints.map(({ id }) => id)).toEqual([
      list,
      save,
    ]);
  });
});

describe('API 명세 동시 편집', () => {
  it('같은 필드 표의 다른 줄 · 다른 태그를 동시에 고쳐도 둘 다 남는다', () => {
    const { doc, schema, field, save } = setup();
    const peer = peerOf(doc);
    updateApiField(doc, field, { dataType: 'uuid' });
    addApiField(peer, { parent: schema, name: 'memo' });
    setApiEndpointTag(doc, save, { tag: 'saves', on: true });
    setApiEndpointTag(peer, save, { tag: 'posting', on: true });
    merge(doc, peer);

    const view = selectApiSpec(peer);
    expect(view).toEqual(selectApiSpec(doc));
    expect(view.schemas[0]?.fields.map((f) => [f.name, f.dataType])).toEqual([
      ['postingId', 'uuid'],
      ['memo', 'string'],
    ]);
    expect(view.endpoints[0]?.tags).toEqual(['posting', 'saves']);
  });

  it('동시에 만들어 겹친 엔드포인트는 둘 다 남고, 겹침을 알 수 있고, 저장된다', () => {
    const { doc } = setup();
    const peer = peerOf(doc);
    const input = { method: 'get', path: '/saves' } as const;
    const mine = idOf(addApiEndpoint(doc, input));
    const theirs = idOf(addApiEndpoint(peer, input));
    merge(doc, peer);

    expect(fixedDocDuplicates(doc, 'api_spec')).toEqual(
      new Set([mine, theirs]),
    );
    expect(updateApiEndpoint(doc, mine, { summary: '목록' }).ok).toBe(true);
    expect(spec(doc).items).toHaveProperty(theirs);
    updateApiEndpoint(doc, mine, { path: '/saved-postings' });
    expect(fixedDocDuplicates(doc, 'api_spec').size).toBe(0);
  });
});

describe('API 명세 투영 · 이력', () => {
  it('세 종류의 anchor를 이름과 함께 투영하고, 이름이 바뀌어도 id가 그대로다(CM-4)', () => {
    const { doc, schema, error, save } = setup();
    updateApiEndpoint(doc, save, { path: '/saved-postings' });
    expect(
      projectFixedDoc(spec(doc), 'api_spec').map((a) => [
        a.itemKey,
        a.kind,
        a.label,
      ]),
    ).toEqual([
      [save, 'endpoint', 'POST /saved-postings'],
      [schema, 'api_schema', 'SavedPosting'],
      [error, 'error_code', 'SAVE_LIMIT_EXCEEDED'],
    ]);
    expect(findFixedDocItem(doc, 'api_spec', 'POST /saved-postings')).toBe(
      save,
    );
    expect(findFixedDocItem(doc, 'api_spec', 'POST /saves')).toBeNull();
  });

  it('content_hash 입력에는 딸린 항목까지 기본값이 아닌 칸만 있다', () => {
    const doc = newDoc();
    const save = idOf(addApiEndpoint(doc, { method: 'post', path: '/saves' }));
    expect(hashInput(doc, save)).toBe('{"method":"post","path":"/saves"}');
    const response = idOf(addApiResponse(doc, { parent: save, status: 200 }));
    const field = idOf(addApiField(doc, { parent: response, name: 'id' }));
    expect(JSON.parse(hashInput(doc, save)!)).toEqual({
      method: 'post',
      path: '/saves',
      responses: {
        [response]: { status: 200, fields: { [field]: { name: 'id' } } },
      },
    });
  });

  it('content_hash 입력은 계약이 바뀔 때만 바뀐다', () => {
    const { doc, save, response } = setup();
    const before = hashInput(doc, save);
    setApiEndpointTag(doc, save, { tag: 'saves', on: true });
    updateApiEndpoint(doc, save, { requestExample: '{}' });
    moveFixedItem(doc, save, { after: null });
    expect(hashInput(doc, save)).toBe(before);

    addApiField(doc, { parent: response, name: 'memo' });
    expect(hashInput(doc, save)).not.toBe(before);
  });

  it('순서 · 설명 글 · 분류만 바꾸면 content_hash 입력이 그대로다', () => {
    const { doc, schema, field, error, save, response } = setup();
    const memo = idOf(addApiField(doc, { parent: schema, name: 'memo' }));
    const param = idOf(addApiParam(doc, { parent: save, name: 'dryRun' }));
    const before = hashInput(doc, save);

    moveFixedItem(doc, memo, { after: null });
    moveFixedItem(doc, field, { after: memo });
    updateApiEndpoint(doc, save, { summary: '저장', description: '저장한다' });
    updateApiParam(doc, param, { description: '시험 실행' });
    updateApiField(doc, field, { description: '공고 id' });
    updateApiSchema(doc, schema, { description: '저장한 공고' });
    updateApiErrorCode(doc, error, { message: '가득 참', handling: '안내' });
    updateApiResponse(doc, response, { example: '{}' });
    expect(hashInput(doc, save)).toBe(before);
  });

  it('가리키는 공용 스키마 · 에러 코드가 바뀌면 content_hash 입력도 바뀐다(AC-CD-19)', () => {
    const { doc, schema, field, error, save } = setup();
    const inner = idOf(addApiSchema(doc, { name: 'Posting' }));
    addApiField(doc, { parent: schema, name: 'posting', ref: inner });
    const other = idOf(addApiEndpoint(doc, { method: 'get', path: '/me' }));
    const seen = [hashInput(doc, save)];
    const untouched = hashInput(doc, other);
    const changes = () => {
      const now = hashInput(doc, save);
      expect(seen).not.toContain(now);
      seen.push(now);
    };

    updateApiField(doc, field, { required: false });
    changes();
    addApiField(doc, { parent: inner, name: 'title' });
    changes();
    updateApiErrorCode(doc, error, { httpStatus: 422 });
    changes();
    expect(hashInput(doc, other)).toBe(untouched);
  });

  it('공용 스키마끼리 서로 가리켜도 투영이 끝난다', () => {
    const { doc, schema, save } = setup();
    const inner = idOf(addApiSchema(doc, { name: 'Posting' }));
    addApiField(doc, { parent: schema, name: 'posting', ref: inner });
    addApiField(doc, { parent: inner, name: 'saved', ref: schema });
    const { schemas } = JSON.parse(hashInput(doc, save)!) as {
      schemas: Record<string, unknown>;
    };
    expect(Object.keys(schemas)).toEqual([schema, inner].sort());
  });

  it('지운 항목은 이름을 가진 채 deleted로 남는다', () => {
    const { doc, save } = setup();
    deleteFixedItem(doc, save);
    expect(projectFixedDoc(spec(doc), 'api_spec')[0]).toMatchObject({
      itemKey: save,
      label: 'POST /saves',
      deleted: true,
    });
  });

  it('이력은 딸린 항목의 변화를 부모 항목의 바뀐 칸으로 보인다(CM-6)', () => {
    const { doc, schema, save, error } = setup();
    const before = spec(doc);
    addApiParam(doc, { parent: save, name: 'page' });
    updateApiEndpoint(doc, save, { summary: '저장 공고 추가' });
    deleteFixedItem(doc, error);
    const added = idOf(addApiSchema(doc, { name: 'ErrorBody' }));
    moveFixedItem(doc, schema, { after: null });

    const change = (itemKey: string, label: string) => ({
      itemKey,
      label,
      code: null,
    });
    expect(diffFixedDoc(before, spec(doc), 'api_spec')).toEqual([
      {
        ...change(save, 'POST /saves'),
        kind: 'updated',
        fields: ['errors', 'params', 'summary'],
      },
      { ...change(added, 'ErrorBody'), kind: 'added', fields: [] },
      {
        ...change(error, 'SAVE_LIMIT_EXCEEDED'),
        kind: 'deleted',
        fields: [],
      },
    ]);
  });
});
