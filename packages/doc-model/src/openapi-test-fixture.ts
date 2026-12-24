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
} from './api-spec-commands.ts';
import { selectApiSpec } from './api-spec-view.ts';
import { idOf, newDoc } from './fixed-doc-test-fixture.ts';
import { type OpenApiRead, readOpenApi } from './openapi-read.ts';
import { writeOpenApi } from './openapi-write.ts';

/** 받는 파일을 읽은 값. 거부하면 던진다 */
export function read(root: unknown) {
  const result: OpenApiRead = readOpenApi(root);
  if (!result.ok) {
    throw new Error(`${result.problem} ${result.place}`);
  }
  return result;
}

/** 파일로 내보냈다가 읽은 값 */
export const exported = (doc: Y.Doc): unknown =>
  JSON.parse(JSON.stringify(writeOpenApi(selectApiSpec(doc), 'API 명세')));

const CONFLICT = 409;
const TEAPOT = 418;

function addSchemas(doc: Y.Doc): string {
  const posting = idOf(
    addApiSchema(doc, { name: 'Posting', description: '공고' }),
  );
  const kind = idOf(addApiSchema(doc, { name: 'Kind', kind: 'enum' }));
  const level = idOf(addApiSchema(doc, { name: 'Level', kind: 'enum' }));
  addApiField(doc, { parent: kind, name: 'full', description: '정규직' });
  addApiField(doc, { parent: kind, name: '001' });
  addApiField(doc, { parent: level, name: '1', dataType: 'integer' });
  addApiField(doc, { parent: level, name: '2', dataType: 'integer' });
  const field = (name: string, rest: object = {}) =>
    addApiField(doc, { parent: posting, name, ...rest });
  field('id', { dataType: 'uuid' });
  field('createdAt', { dataType: 'datetime', description: '만든 때' });
  field('tags', { dataType: 'string[]', required: false, nullable: true });
  field('note', { dataType: 'string(200)', nullable: true });
  field('any', { dataType: 'any', nullable: true });
  field('kind', { ref: kind, dataType: 'object', nullable: true });
  field('similar', { ref: posting, dataType: 'array', nullable: true });
  field('__proto__', { dataType: 'int64' });
  const errorBody = idOf(addApiSchema(doc, { name: 'ErrorBody' }));
  addApiField(doc, { parent: errorBody, name: 'code' });
  return posting;
}

function addErrors(doc: Y.Doc) {
  const error = (code: string, httpStatus: number) =>
    idOf(
      addApiErrorCode(doc, {
        code,
        httpStatus,
        message: '한도 초과',
        handling: '토스트',
      }),
    );
  const errors = [
    error('SAVE_LIMIT_EXCEEDED', CONFLICT),
    error('ALREADY_SAVED', CONFLICT),
  ];
  error('UNUSED', TEAPOT);
  return errors;
}

function addSaveEndpoint(doc: Y.Doc, posting: string): string {
  const errors = addErrors(doc);
  const save = idOf(
    addApiEndpoint(doc, {
      method: 'post',
      path: '/saves/{id}',
      summary: '저장',
      description: '여러 줄\n설명',
      status: 'stable',
      auth: 'admin',
      repoAlias: 'BE',
      requestContentType: 'application/x-www-form-urlencoded',
      requestExample: '{\n  "postingId": "1"\n}',
    }),
  );
  setApiEndpointTag(doc, save, { tag: 'saves', on: true });
  for (const errorCode of errors) {
    setApiEndpointError(doc, save, { errorCode, on: true });
  }
  addApiParam(doc, { parent: save, name: 'id', in: 'path', dataType: 'uuid' });
  addApiParam(doc, {
    parent: save,
    name: 'dryRun',
    dataType: 'boolean',
    required: true,
    description: '미리 보기',
  });
  addApiField(doc, { parent: save, name: 'postingId' });
  addApiResponse(doc, { parent: save, status: 201, schema: posting });
  const inline = idOf(
    addApiResponse(doc, { parent: save, status: CONFLICT, example: '{"a":1}' }),
  );
  addApiField(doc, { parent: inline, name: 'left', dataType: 'integer' });
  return save;
}

function addListEndpoint(doc: Y.Doc, posting: string): string {
  const list = idOf(
    addApiEndpoint(doc, {
      method: 'get',
      path: '/saves/{id}',
      status: 'deprecated',
      auth: 'none',
      requestSchema: posting,
      requestList: true,
    }),
  );
  addApiResponse(doc, {
    parent: list,
    status: 200,
    schema: posting,
    list: true,
    example: '"글"',
  });
  addApiResponse(doc, { parent: list, status: 204 });
  return list;
}

/** 칸마다 기본값이 아닌 값을 넣은 문서 */
export function fullSpec() {
  const doc = newDoc();
  const posting = addSchemas(doc);
  const save = addSaveEndpoint(doc, posting);
  const list = addListEndpoint(doc, posting);
  addApiEndpoint(doc, { method: 'get', path: '/health' });
  return { doc, posting, save, list };
}
