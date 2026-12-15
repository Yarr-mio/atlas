import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { deleteItem, insertItem, moveItem, updateItem } from './commands.ts';
import { selectItem, selectItems } from './selectors.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';
const D = '00000000-0000-4000-8000-00000000000d';

const ids = (doc: Y.Doc) => selectItems(doc).map((item) => item.id);

function sync(from: Y.Doc, to: Y.Doc): void {
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)));
}

describe('doc-model 명령', () => {
  it('넣기: 기본은 맨 뒤, after null은 맨 앞, after id는 그 뒤', () => {
    const doc = new Y.Doc();
    insertItem(doc, { id: A, fields: { title: 'a' } });
    insertItem(doc, { id: B, fields: {}, after: null });
    insertItem(doc, { id: C, fields: {}, after: B });
    expect(ids(doc)).toEqual([B, C, A]);
    expect(selectItem(doc, A)?.fields).toEqual({ title: 'a' });
  });

  // 리뷰(2026-12-17): 같은 pos 다음에 넣을 때 예외가 나던 버그의 회귀 테스트
  it('동시에 맨 뒤에 넣어 pos가 겹쳐도, 그 앞 항목 뒤에 넣을 수 있다', () => {
    const left = new Y.Doc();
    insertItem(left, { id: A, fields: {} });
    const right = new Y.Doc();
    sync(left, right);
    insertItem(left, { id: B, fields: {} });
    insertItem(right, { id: C, fields: {} });
    sync(left, right);
    sync(right, left);
    expect(() =>
      insertItem(left, { id: D, fields: {}, after: B }),
    ).not.toThrow();
    expect(ids(left).indexOf(D)).toBeGreaterThan(ids(left).indexOf(B));
  });

  it('고치기는 칸 단위로 합쳐진다', () => {
    const left = new Y.Doc();
    insertItem(left, { id: A, fields: { title: 't', note: 'n' } });
    const right = new Y.Doc();
    sync(left, right);
    updateItem(left, A, { title: 'left' });
    updateItem(right, A, { note: 'right' });
    sync(left, right);
    sync(right, left);
    expect(selectItem(left, A)?.fields).toEqual({
      title: 'left',
      note: 'right',
    });
  });

  it('옮기기는 pos만 바꾼다', () => {
    const doc = new Y.Doc();
    for (const id of [A, B, C]) insertItem(doc, { id, fields: {} });
    expect(moveItem(doc, C, { after: null })).toBe(true);
    expect(moveItem(doc, A, { after: B })).toBe(true);
    expect(ids(doc)).toEqual([C, B, A]);
  });

  it('지우기는 소프트 삭제이고 없는 항목 명령은 false', () => {
    const doc = new Y.Doc();
    insertItem(doc, { id: A, fields: {} });
    expect(deleteItem(doc, A)).toBe(true);
    expect(ids(doc)).toEqual([]);
    expect(deleteItem(doc, A)).toBe(false);
    expect(updateItem(doc, A, { title: 'x' })).toBe(false);
    expect(moveItem(doc, B, {})).toBe(false);
  });

  it('같은 자리 동시 삽입은 id 순으로 정해진다', () => {
    const left = new Y.Doc();
    const right = new Y.Doc();
    insertItem(left, { id: B, fields: {} });
    insertItem(right, { id: A, fields: {} });
    sync(left, right);
    sync(right, left);
    expect(ids(left)).toEqual([A, B]);
    expect(ids(right)).toEqual([A, B]);
  });

  it('명령이 관리하는 칸(pos · deleted)은 직접 쓸 수 없다', () => {
    const doc = new Y.Doc();
    expect(() => insertItem(doc, { id: A, fields: { pos: 'a0' } })).toThrow();
    insertItem(doc, { id: A, fields: {} });
    expect(() => updateItem(doc, A, { deleted: true })).toThrow();
  });

  it('origin을 트랜잭션에 넘긴다(L1 trackedOrigins)', () => {
    const doc = new Y.Doc();
    const origins: unknown[] = [];
    doc.on('afterTransaction', (tr) => origins.push(tr.origin));
    insertItem(doc, { id: A, fields: {} }, 'me');
    expect(origins).toEqual(['me']);
  });
});
