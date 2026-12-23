import { describe, expect, it } from 'vitest';
import {
  addApiEndpoint,
  addApiErrorCode,
  setApiEndpointTag,
  updateApiEndpoint,
} from './api-spec-commands.ts';
import { importApiSpec } from './api-spec-import.ts';
import { planApiImport } from './api-spec-import-plan.ts';
import { selectApiSpec } from './api-spec-view.ts';
import { deleteFixedItem } from './fixed-doc-commands.ts';
import { contentOf, merge, newDoc, peerOf } from './fixed-doc-test-fixture.ts';
import { exported, fullSpec, read } from './openapi-test-fixture.ts';
const NONE = { endpoint: [], schema: [], error_code: [] };

describe('OpenAPI 내보내기 → 가져오기', () => {
  it('내보낸 것을 다시 가져오면 바뀌는 것도 못 담은 것도 없다', () => {
    const { doc } = fullSpec();
    const { draft, notes } = read(exported(doc));
    expect(notes).toEqual([]);
    expect(planApiImport(doc, draft)).toEqual(NONE);
  });

  it('빈 문서에 가져오면 같은 명세가 되고, 저장 검증을 통과한다', () => {
    const { doc } = fullSpec();
    const file = exported(doc);
    const other = newDoc();
    importApiSpec(other, read(file).draft);
    contentOf(other, 'api_spec');
    expect(exported(other)).toEqual(file);
    expect(planApiImport(other, read(file).draft)).toEqual(NONE);
  });

  it('내보낸 뒤 고친 것은 그 파일로 되돌아간다(비운 칸 · 더한 에러 코드까지)', () => {
    const { doc, list, posting } = fullSpec();
    const file = exported(doc);
    updateApiEndpoint(doc, list, { summary: '새 요약', repoAlias: 'FE' });
    setApiEndpointTag(doc, list, { tag: '새 태그', on: true });
    addApiErrorCode(doc, { code: 'EXTRA', httpStatus: 400 });
    deleteFixedItem(doc, posting);
    const { draft } = read(file);
    expect(planApiImport(doc, draft)).toMatchObject({
      endpoint: [
        { kind: 'updated', name: 'POST /saves/{id}', fields: ['responses'] },
        {
          kind: 'updated',
          name: 'GET /saves/{id}',
          fields: [
            'repoAlias',
            'requestSchema',
            'responses',
            'summary',
            'tags',
          ],
        },
      ],
      schema: [{ kind: 'added', name: 'Posting', fields: [] }],
      error_code: [{ kind: 'deleted', name: 'EXTRA', fields: [] }],
    });
    importApiSpec(doc, draft);
    contentOf(doc, 'api_spec');
    expect(planApiImport(doc, draft)).toEqual(NONE);
  });

  it('동시에 만들어 겹친 항목이 있어도 다시 가져올 때 지우지 않는다', () => {
    const doc = newDoc();
    const peer = peerOf(doc);
    addApiEndpoint(doc, { method: 'get', path: '/a' });
    addApiEndpoint(peer, { method: 'get', path: '/a' });
    merge(doc, peer);
    expect(planApiImport(doc, read(exported(doc)).draft)).toEqual(NONE);
    expect(selectApiSpec(doc).endpoints).toHaveLength(2);
  });
});
