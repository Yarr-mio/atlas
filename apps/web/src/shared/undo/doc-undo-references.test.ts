import {
  addApiEndpoint,
  addApiErrorCode,
  addApiField,
  addApiResponse,
  addApiSchema,
  checkDocument,
  deleteFixedItem,
  ensureSchemaVersion,
  fixedDocDependents,
  selectApiSpec,
  setApiEndpointError,
  updateApiEndpoint,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { idOf } from '@/shared/testing/created-id';
import { pair } from '@/shared/undo/testing/undo-pair';

describe('팀원이 고른 내 공용 스키마 · 에러 코드', () => {
  const catalogPair = () => {
    const s = pair(fixedDocDependents);
    ensureSchemaVersion(s.mine);
    const endpoint = idOf(
      addApiEndpoint(s.mine, { method: 'get', path: '/me' }),
    );
    const schema = idOf(addApiSchema(s.mine, { name: 'User' }, {}, s.origin));
    s.undo.stopCapturing();
    const error = idOf(
      addApiErrorCode(
        s.mine,
        { code: 'NOT_FOUND', httpStatus: 404 },
        {},
        s.origin,
      ),
    );
    s.sync();
    return { ...s, endpoint, schema, error };
  };

  it('팀원의 응답 · 필드 · 요청이 가리키면 스키마 추가를 되돌려도 남는다', () => {
    const uses: ((s: ReturnType<typeof catalogPair>) => void)[] = [
      ({ theirs, endpoint, schema }) =>
        addApiResponse(theirs, { parent: endpoint, status: 200, schema }),
      ({ theirs, endpoint, schema }) =>
        addApiField(theirs, { parent: endpoint, name: 'user', ref: schema }),
      ({ theirs, endpoint, schema }) =>
        updateApiEndpoint(theirs, endpoint, { requestSchema: schema }),
    ];
    for (const use of uses) {
      const s = catalogPair();
      use(s);
      s.sync();
      s.undo.undo();
      s.undo.undo();
      s.sync();
      expect(selectApiSpec(s.theirs).schemas.map((x) => x.name)).toEqual([
        'User',
      ]);
      expect(checkDocument(s.theirs, 'api_spec').ok).toBe(true);
    }
  });

  it('팀원이 고른 에러 코드는 남고, 고르지 않은 스키마는 되돌아간다', () => {
    const s = catalogPair();
    setApiEndpointError(s.theirs, s.endpoint, {
      errorCode: s.error,
      on: true,
    });
    s.sync();
    s.undo.undo();
    s.undo.undo();
    const spec = selectApiSpec(s.mine);
    expect(spec.endpoints[0]?.errors).toEqual([s.error]);
    expect(spec.schemas).toEqual([]);
  });

  it('팀원이 고른 내 스키마를 지웠다 되살려도 참조가 남고, 추가를 되돌려도 지워지지 않는다', () => {
    const s = catalogPair();
    s.undo.undo();
    addApiResponse(s.theirs, {
      parent: s.endpoint,
      status: 200,
      schema: s.schema,
    });
    s.sync();
    s.undo.stopCapturing();
    deleteFixedItem(s.mine, s.schema, s.origin);
    const schemas = () => selectApiSpec(s.mine).schemas.map(({ id }) => id);
    const used = () => selectApiSpec(s.mine).endpoints[0]?.responses[0]?.schema;
    expect(schemas()).toEqual([]);

    s.undo.undo();
    expect([schemas(), used()]).toEqual([[s.schema], s.schema]);
    s.undo.redo();
    expect(schemas()).toEqual([]);
    s.undo.undo();
    s.undo.undo();
    s.sync();
    expect([schemas(), used()]).toEqual([[s.schema], s.schema]);
    expect(checkDocument(s.theirs, 'api_spec').ok).toBe(true);
  });

  it('팀원이 골랐다가 뺐으면 추가를 되돌린다', () => {
    const s = catalogPair();
    const pick = { errorCode: s.error, on: true };
    setApiEndpointError(s.theirs, s.endpoint, pick);
    setApiEndpointError(s.theirs, s.endpoint, { ...pick, on: false });
    s.sync();
    s.undo.undo();
    expect(selectApiSpec(s.mine).errorCodes).toEqual([]);
  });
});
