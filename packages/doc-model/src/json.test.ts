import { DOC_SCHEMA_VERSION } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { insertItem } from './commands.ts';
import { checkDocument } from './json.ts';
import { selectSchemaVersion } from './selectors.ts';
import {
  ensureSchemaVersion,
  itemsOf,
  type ItemValue,
  metaOf,
} from './structure.ts';

const A = '00000000-0000-4000-8000-00000000000a';

describe('저장 검증', () => {
  it('새 문서는 구조 버전을 적으면 통과한다', () => {
    const doc = new Y.Doc();
    expect(checkDocument(doc)).toEqual({
      ok: false,
      paths: ['meta.schemaVersion'],
    });
    ensureSchemaVersion(doc);
    insertItem(doc, { id: A, fields: { title: 't' } });
    const result = checkDocument(doc);
    expect(result.ok).toBe(true);
    expect(selectSchemaVersion(doc)).toBe(DOC_SCHEMA_VERSION);
  });

  it('이미 버전이 있으면 덮어쓰지 않는다', () => {
    const doc = new Y.Doc();
    metaOf(doc).set('schemaVersion', DOC_SCHEMA_VERSION + 1);
    ensureSchemaVersion(doc);
    expect(selectSchemaVersion(doc)).toBe(DOC_SCHEMA_VERSION + 1);
  });

  it('pos 없는 항목 · UUID 아닌 id는 경로와 함께 실패한다', () => {
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    itemsOf(doc).set(A, new Y.Map<ItemValue>());
    itemsOf(doc).set('not-uuid', new Y.Map<ItemValue>([['pos', 'a0']]));
    const result = checkDocument(doc);
    expect(result.ok).toBe(false);
    expect(result.ok ? [] : result.paths).toEqual(
      expect.arrayContaining([`items.${A}.pos`, 'items.not-uuid']),
    );
  });
});
