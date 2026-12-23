import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import {
  addApiEndpoint,
  addApiErrorCode,
  addApiField,
  addApiResponse,
  addApiSchema,
  setApiEndpointError,
  updateApiErrorCode,
  updateApiField,
} from './api-spec-commands.ts';
import type { ApiFieldView, ApiSchemaView } from './api-spec-view.ts';
import { schemaDigests } from './api-schema-contract.ts';
import {
  contentOf,
  digest,
  idOf,
  newDoc,
  projected,
} from './fixed-doc-test-fixture.ts';

const COUNT = 200;
const FIELDS = 10;

const fieldView = (id: string, ref: string | null): ApiFieldView => ({
  id,
  name: id,
  dataType: 'string',
  required: true,
  nullable: false,
  description: '',
  ref,
});

/** 스키마 COUNT개. 필드마다 refOf가 준 번호의 스키마를 가리킨다 */
function schemasOf(
  refOf: (schema: number, line: number) => number | null,
): ApiSchemaView[] {
  return Array.from({ length: COUNT }, (_, schema) => ({
    id: `s${schema}`,
    deleted: false,
    name: `Schema${schema}`,
    kind: 'object',
    description: '',
    erdTable: null,
    fields: Array.from({ length: FIELDS }, (__, line) => {
      const ref = refOf(schema, line);
      return fieldView(`f${schema}-${line}`, ref === null ? null : `s${ref}`);
    }),
  }));
}

/** 해시를 부른 수와 넣은 글의 길이 */
function counted(schemas: readonly ApiSchemaView[]) {
  const inputs: number[] = [];
  const digests = schemaDigests(schemas, (content) => {
    inputs.push(content.length);
    return digest(content);
  });
  return {
    digests,
    calls: inputs.length,
    length: inputs.reduce((sum, each) => sum + each, 0),
  };
}

function setup() {
  const doc = newDoc();
  const schema = idOf(addApiSchema(doc, { name: 'SavedPosting' }));
  const field = idOf(addApiField(doc, { parent: schema, name: 'postingId' }));
  const error = idOf(
    addApiErrorCode(doc, { code: 'SAVE_LIMIT_EXCEEDED', httpStatus: 409 }),
  );
  const save = idOf(addApiEndpoint(doc, { method: 'post', path: '/saves' }));
  addApiResponse(doc, { parent: save, status: 201, schema });
  setApiEndpointError(doc, save, { errorCode: error, on: true });
  return { doc, schema, field, error, save };
}

const hashInput = (doc: Y.Doc, id: string) =>
  projected(contentOf(doc, 'api_spec'), 'api_spec').find(
    (anchor) => anchor.itemKey === id,
  )?.content;

describe('엔드포인트 계약에 담는 공용 스키마', () => {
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

  it('서로 가리키는 공용 스키마는 어느 쪽을 가리켜도 같은 해시고, 한쪽이 바뀌면 함께 바뀐다', () => {
    const { doc, schema, save } = setup();
    const inner = idOf(addApiSchema(doc, { name: 'Posting' }));
    addApiField(doc, { parent: schema, name: 'posting', ref: inner });
    addApiField(doc, { parent: inner, name: 'saved', ref: schema });
    const list = idOf(
      addApiEndpoint(doc, {
        method: 'get',
        path: '/saves',
        requestSchema: inner,
      }),
    );
    const hashes = () =>
      [save, list].flatMap((id) => {
        const { schemas } = JSON.parse(hashInput(doc, id)!) as {
          schemas: Record<string, string>;
        };
        return Object.values(schemas);
      });
    const [before, same] = hashes();
    expect(same).toBe(before);

    addApiField(doc, { parent: inner, name: 'title' });
    const [after, alsoAfter] = hashes();
    expect(after).not.toBe(before);
    expect(alsoAfter).toBe(after);
  });
});

describe('공용 스키마 해시의 계산량', () => {
  const unlinked = counted(schemasOf(() => null));

  it('뒤 스키마를 모두 가리켜도 스키마마다 한 번, 글은 참조 수만큼만 는다', () => {
    const chained = counted(
      schemasOf((schema, line) =>
        schema + line + 1 < COUNT ? schema + line + 1 : null,
      ),
    );
    expect(chained.calls).toBe(COUNT);
    expect(new Set(chained.digests.values()).size).toBe(COUNT);
    expect(chained.length).toBeLessThan(unlinked.length * 4);
  });

  it('모두 서로 가리키면 묶음 하나를 한 번만 계산하고, 읽는 순서와 상관없이 같다', () => {
    const ring = schemasOf((schema, line) => (schema + line + 1) % COUNT);
    const forward = counted(ring);
    expect(forward.calls).toBe(1);
    expect(forward.length).toBeLessThan(unlinked.length * 4);
    expect(counted([...ring].reverse()).digests.get('s0')).toBe(
      forward.digests.get('s0'),
    );
  });
});
