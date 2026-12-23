import {
  addApiEndpoint,
  addApiErrorCode,
  addApiField,
  addApiResponse,
  addApiSchema,
  ensureSchemaVersion,
  type FixedDocEdit,
  setApiEndpointError,
  setApiEndpointTag,
} from '@polaris/doc-model';
import * as Y from 'yjs';

export function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(edit.reason);
  }
  return edit.id;
}

function addSchemas(doc: Y.Doc) {
  const add = (name: string, description = '') =>
    idOf(addApiSchema(doc, { name, description }));
  const posting = add('SavedPosting', '저장한 공고 한 건');
  const create = add('SavedPostingCreate');
  add('Posting');
  add('User');
  add('ErrorBody');
  const field = (parent: string, name: string, description: string) =>
    addApiField(doc, { parent, name, description });
  field(posting, 'id', '저장 ID');
  field(posting, 'postingId', '공고 ID');
  addApiField(doc, {
    parent: posting,
    name: 'memo',
    required: false,
    description: '메모, 200자 이하',
  });
  addApiField(doc, {
    parent: posting,
    name: 'createdAt',
    dataType: 'datetime',
    description: '저장 시각',
  });
  field(create, 'postingId', '저장할 공고 ID');
  addApiField(doc, {
    parent: create,
    name: 'memo',
    required: false,
    description: '메모, 200자 이하',
  });
  return { posting, create };
}

const HTTP = { conflict: 409, unauthorized: 401, notFound: 404 };
const ERRORS = [
  [
    'SAVE_LIMIT_EXCEEDED',
    HTTP.conflict,
    '저장 한도(100개) 초과',
    '한도 안내 토스트',
  ],
  ['UNAUTHORIZED', HTTP.unauthorized, '로그인이 필요함', '로그인 화면으로'],
  [
    'POSTING_NOT_FOUND',
    HTTP.notFound,
    '공고를 찾을 수 없음',
    '목록으로 돌려보냄',
  ],
] as const;

const LISTED = [
  ['delete', '/saves/{id}', 'saves'],
  ['get', '/postings', 'postings'],
  ['get', '/postings/{id}', 'postings'],
  ['patch', '/postings/{id}', 'postings'],
  ['post', '/auth/login', 'auth'],
] as const;

/** 피그마 D12의 예시 명세 */
export function sampleSpec() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  const { posting, create } = addSchemas(doc);
  const [limit, unauthorized] = ERRORS.map(
    ([code, httpStatus, message, handling]) =>
      idOf(addApiErrorCode(doc, { code, httpStatus, message, handling })),
  );
  const endpoint = (
    input: Parameters<typeof addApiEndpoint>[1],
    tag: string,
  ) => {
    const id = idOf(addApiEndpoint(doc, input));
    setApiEndpointTag(doc, id, { tag, on: true });
    return id;
  };
  const list = endpoint({ method: 'get', path: '/saves' }, 'saves');
  addApiResponse(doc, {
    parent: list,
    status: 200,
    schema: posting,
    list: true,
  });
  const save = endpoint(
    {
      method: 'post',
      path: '/saves',
      summary: '저장 공고 추가',
      status: 'stable',
      repoAlias: 'BE',
      requestSchema: create,
    },
    'saves',
  );
  addApiResponse(doc, { parent: save, status: 201, schema: posting });
  for (const errorCode of [limit!, unauthorized!]) {
    setApiEndpointError(doc, save, { errorCode, on: true });
  }
  for (const [method, path, tag] of LISTED) {
    endpoint({ method, path }, tag);
  }
  endpoint(
    { method: 'post', path: '/auth/logout', status: 'deprecated' },
    'auth',
  );
  return { doc, posting, create, list, save };
}
