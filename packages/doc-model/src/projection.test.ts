import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { deleteItem, insertItem, moveItem, updateItem } from './commands.ts';
import { checkDocument } from './json.ts';
import { acknowledgeLink, addLink, removeLink } from './link-commands.ts';
import { canonicalJson, projectDocument } from './projection.ts';
import { ensureSchemaVersion } from './structure.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const L = '00000000-0000-4000-8000-0000000000c1';
const OTHER_DOC = '00000000-0000-4000-8000-0000000000d1';

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

function project(doc: Y.Doc) {
  const check = checkDocument(doc);
  if (!check.ok) {
    throw new Error(check.paths.join(','));
  }
  return projectDocument(check.content, 'prd');
}

describe('투영 입력 (S-2 · S-3)', () => {
  it('항목을 문서 종류의 anchor로, 제목 · 코드를 이름 · 코드로 뽑는다', () => {
    const doc = newDoc();
    insertItem(doc, { id: A, fields: { title: '로그인', code: 'FR-01' } });
    insertItem(doc, { id: B, fields: { note: 'x' } });
    deleteItem(doc, B);
    expect(project(doc).anchors).toEqual([
      expect.objectContaining({
        itemKey: A,
        kind: 'requirement',
        label: '로그인',
        code: 'FR-01',
        deleted: false,
      }),
      expect.objectContaining({
        itemKey: B,
        label: '',
        code: null,
        deleted: true,
      }),
    ]);
  });

  it('내용 입력은 순서 · 삭제에 따라 바뀌지 않고 칸 값에만 따라 바뀐다', () => {
    const doc = newDoc();
    insertItem(doc, { id: A, fields: { title: 't' } });
    insertItem(doc, { id: B, fields: {} });
    const before = project(doc).anchors[0]?.content;
    moveItem(doc, A, { after: B });
    expect(project(doc).anchors[0]?.content).toBe(before);
    updateItem(doc, A, { title: 'u' });
    expect(project(doc).anchors[0]?.content).not.toBe(before);
  });

  it('키 순서가 달라도 같은 정규화 JSON이다', () => {
    expect(canonicalJson({ b: 1, a: [{ d: 2, c: null }] })).toBe(
      canonicalJson({ a: [{ c: null, d: 2 }], b: 1 }),
    );
  });

  it('링크를 더하고 확인하고 지우면 투영 입력에 그대로 나온다', () => {
    const doc = newDoc();
    insertItem(doc, { id: A, fields: {} });
    addLink(doc, {
      id: L,
      source: A,
      targetDocument: OTHER_DOC,
      targetItem: B,
      kind: 'trace',
    });
    expect(project(doc).links).toEqual([
      {
        linkKey: L,
        source: A,
        targetDocument: OTHER_DOC,
        targetItem: B,
        kind: 'trace',
      },
    ]);
    expect(acknowledgeLink(doc, L, 'hash')).toBe(true);
    expect(project(doc).links[0]?.acknowledgedHash).toBe('hash');
    expect(removeLink(doc, L)).toBe(true);
    expect(removeLink(doc, L)).toBe(false);
    expect(project(doc).links).toEqual([]);
  });
});
