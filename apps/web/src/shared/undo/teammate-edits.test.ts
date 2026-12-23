import {
  deleteItem,
  insertItem,
  moveItem,
  selectItem,
  updateItem,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { createDocUndoManager } from '@/shared/undo/doc-undo-manager';

const REMOTE = 'remote';

/** 내가 만든 항목 a · b가 팀원에게도 있는 두 문서. mine · theirs는 고친 뒤 서로 주고받는다 */
function sharedItems() {
  const doc = new Y.Doc();
  const theirDoc = new Y.Doc();
  const origin = {};
  const undo = createDocUndoManager(doc, origin);
  const sync = () => {
    Y.applyUpdate(theirDoc, Y.encodeStateAsUpdate(doc), REMOTE);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(theirDoc), REMOTE);
  };
  const mine = (edit: (doc: Y.Doc, origin: object) => void) => {
    edit(doc, origin);
    undo.stopCapturing();
    sync();
  };
  const theirs = (edit: (doc: Y.Doc) => void) => {
    edit(theirDoc);
    sync();
  };
  for (const id of ['a', 'b']) {
    mine((d, o) => insertItem(d, { id, fields: { title: `나 ${id}` } }, o));
  }
  const fields = (id: string) => selectItem(doc, id)?.fields;
  const order = () =>
    ['a', 'b'].sort((x, y) =>
      (selectItem(doc, x)?.pos ?? '') < (selectItem(doc, y)?.pos ?? '')
        ? -1
        : 1,
    );
  return { doc, undo, mine, theirs, fields, order };
}

describe('내가 만들고 팀원이 고친 항목의 ⌘Z', () => {
  it('지운 항목이 팀원이 고친 내용 그대로 되살아나고, 다시 실행하면 다시 지워진다', () => {
    const s = sharedItems();
    s.theirs((doc) => updateItem(doc, 'a', { title: '팀원', body: '팀원' }));
    s.mine((doc, origin) => deleteItem(doc, 'a', origin));
    expect(s.fields('a')).toBeUndefined();
    s.undo.undo();
    expect(s.fields('a')).toEqual({ title: '팀원', body: '팀원' });
    s.undo.redo();
    expect(s.fields('a')).toBeUndefined();
    s.undo.undo();
    expect(s.fields('a')).toEqual({ title: '팀원', body: '팀원' });
  });

  it('한 번에 지운 여러 항목이 모두 되살아난다', () => {
    const s = sharedItems();
    s.theirs((doc) => updateItem(doc, 'a', { body: '팀원' }));
    s.mine((doc, origin) =>
      doc.transact(() => {
        deleteItem(doc, 'a');
        deleteItem(doc, 'b');
      }, origin),
    );
    s.undo.undo();
    expect(s.fields('a')).toEqual({ title: '나 a', body: '팀원' });
    expect(s.fields('b')).toEqual({ title: '나 b' });
  });

  it('내가 고친 다른 칸과 새로 채운 칸이 되돌아가고 다시 실행된다', () => {
    const s = sharedItems();
    s.theirs((doc) => updateItem(doc, 'a', { body: '팀원' }));
    s.mine((doc, origin) =>
      updateItem(doc, 'a', { title: '고침', tag: '새 칸' }, origin),
    );
    s.undo.undo();
    expect(s.fields('a')).toEqual({ title: '나 a', body: '팀원' });
    s.undo.redo();
    expect(s.fields('a')).toEqual({
      title: '고침',
      body: '팀원',
      tag: '새 칸',
    });
  });

  it('순서를 바꾼 것이 되돌아간다', () => {
    const s = sharedItems();
    const before = s.order();
    s.theirs((doc) => updateItem(doc, 'b', { body: '팀원' }));
    s.mine((doc, origin) => moveItem(doc, 'b', { after: null }, origin));
    expect(s.order()).not.toEqual(before);
    s.undo.undo();
    expect(s.order()).toEqual(before);
  });

  it('삭제를 되돌린 뒤 만든 단계까지 되돌려도 항목은 남는다', () => {
    const s = sharedItems();
    s.theirs((doc) => updateItem(doc, 'b', { title: '팀원' }));
    s.mine((doc, origin) => deleteItem(doc, 'b', origin));
    s.undo.undo();
    s.undo.undo();
    expect(s.fields('b')).toEqual({ title: '팀원' });
  });

  it('팀원 값을 덮었다가 되돌린 뒤에도 그 값은 팀원 것이라 만든 단계를 되돌려도 남는다', () => {
    const s = sharedItems();
    s.theirs((doc) => updateItem(doc, 'b', { title: '팀원' }));
    s.mine((doc, origin) => updateItem(doc, 'b', { title: '나 2' }, origin));
    s.undo.undo();
    s.undo.undo();
    expect(s.fields('b')).toEqual({ title: '팀원' });
  });

  it('내 고침 사이에 팀원이 고친 칸은 여러 번 되돌려도 팀원 값에서 멈춘다', () => {
    const s = sharedItems();
    s.mine((doc, origin) => updateItem(doc, 'a', { title: '나 1' }, origin));
    s.theirs((doc) => updateItem(doc, 'a', { title: '팀원' }));
    s.mine((doc, origin) => updateItem(doc, 'a', { title: '나 2' }, origin));
    s.undo.undo();
    expect(s.fields('a')).toEqual({ title: '팀원' });
    s.undo.undo();
    expect(s.fields('a')).toEqual({ title: '팀원' });
  });

  it('팀원이 지운 내 항목은 되살리지 않는다', () => {
    const s = sharedItems();
    s.mine((doc, origin) => updateItem(doc, 'a', { title: '고침' }, origin));
    s.theirs((doc) => deleteItem(doc, 'a'));
    s.undo.undo();
    s.undo.undo();
    expect(s.fields('a')).toBeUndefined();
  });
});

describe('내가 만든 본문에 팀원이 쓴 글', () => {
  const PARAGRAPH = 'paragraph';
  const paragraph = (text: string) => {
    const element = new Y.XmlElement(PARAGRAPH);
    element.insert(0, [new Y.XmlText(text)]);
    return element;
  };
  const bodyOf = (doc: Y.Doc) =>
    doc.getMap<Y.Map<unknown>>('items').get('a')?.get('body');
  const writeBody = (doc: Y.Doc, origin?: object) =>
    doc.transact(() => {
      const body = new Y.XmlFragment();
      body.insert(0, [paragraph('나')]);
      doc.getMap<Y.Map<unknown>>('items').get('a')?.set('body', body);
    }, origin);
  const appendText = (doc: Y.Doc, text: string) => {
    const body = bodyOf(doc);
    if (body instanceof Y.XmlFragment) {
      body.push([paragraph(text)]);
    }
  };

  it('본문을 만든 단계를 되돌려도 팀원 문단이 남는다', () => {
    const s = sharedItems();
    s.mine(writeBody);
    s.theirs((doc) => appendText(doc, '팀원'));
    s.undo.undo();
    expect(String(bodyOf(s.doc))).toContain('팀원');
  });

  it('지운 팀원 문단이 되살아나고, 다시 실행하면 다시 지워진다', () => {
    const s = sharedItems();
    s.mine(writeBody);
    s.theirs((doc) => appendText(doc, '팀원'));
    s.mine((doc, origin) =>
      doc.transact(() => {
        const body = bodyOf(doc);
        if (body instanceof Y.XmlFragment) {
          body.delete(1, 1);
        }
      }, origin),
    );
    s.undo.undo();
    expect(String(bodyOf(s.doc))).toContain('팀원');
    s.undo.redo();
    expect(String(bodyOf(s.doc))).not.toContain('팀원');
  });
});
